export interface TerrainMetadata {
  source: string;
  sourceUrl: string;
  attribution: string;
  licenseUrl: string;
  zoom: number;
  tileSize: number;
  tileX: number;
  tileY: number;
  width: number;
  height: number;
  bounds: [number, number, number, number];
  encoding: string;
  samplesUrl: string;
  tileUrl: string;
  pixelSizeMetersAtCenter: number;
  cityMinElevation: number;
  cityMaxElevation: number;
}

export function lngLatToMercator(lng: number, lat: number): [number, number] {
  return [
    (lng + 180) / 360,
    (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2,
  ];
}

export class TerrainModel {
  readonly metadata: TerrainMetadata;
  private readonly samples: Float32Array;

  constructor(metadata: TerrainMetadata, samples: Float32Array) {
    if (
      metadata.encoding !== "float32-le" ||
      samples.length !== metadata.width * metadata.height ||
      !samples.every(Number.isFinite)
    ) {
      throw new Error("O arquivo de elevação está incompleto ou inválido.");
    }
    this.metadata = metadata;
    this.samples = samples;
  }

  atMercator(x: number, y: number): number {
    const { zoom, tileSize, tileX, tileY, width, height } = this.metadata;
    // Matches MapLibre's DEM sample coordinates (no half-pixel shift).
    const px = Math.max(
      0,
      Math.min(width - 1, (x * 2 ** zoom - tileX) * tileSize),
    );
    const py = Math.max(
      0,
      Math.min(height - 1, (y * 2 ** zoom - tileY) * tileSize),
    );
    const x0 = Math.floor(px),
      y0 = Math.floor(py);
    const x1 = Math.min(x0 + 1, width - 1),
      y1 = Math.min(y0 + 1, height - 1);
    const tx = px - x0,
      ty = py - y0;
    const upper =
      this.samples[y0 * width + x0] * (1 - tx) +
      this.samples[y0 * width + x1] * tx;
    const lower =
      this.samples[y1 * width + x0] * (1 - tx) +
      this.samples[y1 * width + x1] * tx;
    return upper * (1 - ty) + lower * ty;
  }

  atLngLat(lng: number, lat: number): number {
    return this.atMercator(...lngLatToMercator(lng, lat));
  }

  foundationElevation(polygon: number[][][]): number {
    // Roofs stay horizontal. Sample edges too, so long buildings do not cut into a hillside.
    const ring = polygon[0];
    let highest = -Infinity;
    let centerX = 0,
      centerY = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const a = lngLatToMercator(ring[i][0], ring[i][1]);
      const b = lngLatToMercator(ring[i + 1][0], ring[i + 1][1]);
      centerX += a[0];
      centerY += a[1];
      for (let step = 0; step <= 4; step++) {
        const t = step / 4;
        highest = Math.max(
          highest,
          this.atMercator(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t),
        );
      }
    }
    return Math.max(
      highest,
      this.atMercator(centerX / (ring.length - 1), centerY / (ring.length - 1)),
    );
  }
}

export async function loadTerrain(signal: AbortSignal): Promise<TerrainModel> {
  const response = await fetch("/data/terrain/terrain.json", { signal });
  if (!response.ok)
    throw new Error("Não foi possível carregar os metadados de elevação.");
  const metadata: TerrainMetadata = await response.json();
  const heights = await fetch(metadata.samplesUrl, { signal });
  if (!heights.ok)
    throw new Error("Não foi possível carregar as altitudes do terreno.");
  const buffer = await heights.arrayBuffer();
  if (buffer.byteLength !== metadata.width * metadata.height * 4)
    throw new Error("O modelo de elevação está incompleto.");
  const view = new DataView(buffer);
  const samples = new Float32Array(metadata.width * metadata.height);
  for (let i = 0; i < samples.length; i++)
    samples[i] = view.getFloat32(i * 4, true);
  return new TerrainModel(metadata, samples);
}
