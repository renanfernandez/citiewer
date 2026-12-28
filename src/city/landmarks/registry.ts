import type { Buildings, Landmark } from "../../types";

export type LandmarkKind = "matriz" | "prefeitura";
export interface LandmarkDefinition {
  kind: LandmarkKind;
  placeName: string;
  label: string;
  height: number;
  referenceUrl: string;
  details: string;
}

export const LANDMARK_DEFINITIONS: LandmarkDefinition[] = [
  {
    kind: "matriz",
    placeName: "Paróquia Santa Isabel",
    label: "Igreja Matriz de Santa Isabel",
    height: 33,
    referenceUrl:
      "https://turismo.santaisabel.sp.gov.br/igreja-matriz-de-santa-isabel/",
    details:
      "Torre central com relógio, vitrais azuis, rosácea, molduras claras e escadaria.",
  },
  {
    kind: "prefeitura",
    placeName: "Prefeitura Municipal de Santa Isabel",
    label: "Prefeitura Municipal de Santa Isabel",
    height: 9.3,
    referenceUrl:
      "https://portalnews.com.br/cidades/2024/11/prefeitura-de-santa-isabel-abre-vagas-de-estagio-em-diferentes-areas",
    details:
      "Fachada branca, faixa vermelha, marquise, entrada envidraçada, rampa e três mastros.",
  },
];

export interface LandmarkPlacement {
  definition: LandmarkDefinition;
  featureId: number;
  polygon: number[][][];
  center: [number, number];
  front: [number, number];
  width: number;
  depth: number;
  rotation: number;
  cameraBearing: number;
}

// MapLibre's mean-earth meter scale, kept independent of WebGL for data validation.
const CIRCUMFERENCE = 2 * Math.PI * 6371008.8;
export function metersBetween(a: number[], b: number[]): [number, number] {
  const scale = CIRCUMFERENCE / 360;
  return [
    (a[0] - b[0]) * scale * Math.cos((b[1] * Math.PI) / 180),
    (b[1] - a[1]) * scale,
  ];
}

function edgeDistance(point: number[], a: number[], b: number[]) {
  const p = metersBetween(point, a),
    v = metersBetween(b, a);
  const t = Math.max(
    0,
    Math.min(1, (p[0] * v[0] + p[1] * v[1]) / (v[0] ** 2 + v[1] ** 2)),
  );
  return Math.hypot(p[0] - v[0] * t, p[1] - v[1] * t);
}

export function resolveLandmarkPlacements(
  buildings: Buildings,
  places: Landmark[],
): LandmarkPlacement[] {
  return LANDMARK_DEFINITIONS.flatMap((definition) => {
    const place = places.find((p) => p.name === definition.placeName);
    if (!place) return [];
    const candidates = buildings.features.flatMap((feature) => {
      const polygons =
        feature.geometry.type === "Polygon"
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;
      return polygons.map((polygon) => ({
        feature,
        polygon,
        distance: Math.min(
          ...polygon[0]
            .slice(1)
            .map((p, i) => edgeDistance(place.coordinates, polygon[0][i], p)),
        ),
      }));
    });
    const match =
      candidates.find(
        (c) => c.feature.properties.name === definition.placeName,
      ) ?? candidates.sort((a, b) => a.distance - b.distance)[0];
    if (!match || match.distance > 25) return [];
    const ring = match.polygon[0].slice(0, -1);
    const origin = place.coordinates;
    const points = ring.map((p) => metersBetween(p, origin));
    const average = [
      points.reduce((sum, p) => sum + p[0], 0) / points.length,
      points.reduce((sum, p) => sum + p[1], 0) / points.length,
    ];
    const target =
      definition.kind === "matriz"
        ? (places.find((p) => p.name === "Praça da Matriz")?.coordinates ??
          place.coordinates)
        : place.coordinates;
    let nearest = Infinity,
      frontEdge = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length];
      // Ignore short decorative recesses when determining the façade's orientation.
      if (Math.hypot(...metersBetween(b, a)) < 5) continue;
      const distance = edgeDistance(target, a, b);
      if (distance < nearest) {
        nearest = distance;
        frontEdge = i;
      }
    }
    const a = points[frontEdge],
      b = points[(frontEdge + 1) % points.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nx = -(b[1] - a[1]) / length,
      nz = (b[0] - a[0]) / length;
    if (
      nx * ((a[0] + b[0]) / 2 - average[0]) +
        nz * ((a[1] + b[1]) / 2 - average[1]) <
      0
    ) {
      nx = -nx;
      nz = -nz;
    }
    const across = points.map((p) => p[0] * nz - p[1] * nx);
    const forward = points.map((p) => p[0] * nx + p[1] * nz);
    const midX = (Math.min(...across) + Math.max(...across)) / 2;
    const midZ = (Math.min(...forward) + Math.max(...forward)) / 2;
    const centerX = midX * nz + midZ * nx,
      centerZ = -midX * nx + midZ * nz;
    const center: [number, number] = [
      origin[0] +
        centerX /
          ((CIRCUMFERENCE / 360) * Math.cos((origin[1] * Math.PI) / 180)),
      origin[1] - centerZ / (CIRCUMFERENCE / 360),
    ];
    const rotation = Math.atan2(nx, nz);
    const cameraBearing = (Math.atan2(-nx, nz) * 180) / Math.PI - 18;
    return [
      {
        definition,
        featureId: Number(match.feature.id),
        polygon: match.polygon,
        center,
        front: [nx, nz] as [number, number],
        width: Math.max(...across) - Math.min(...across),
        depth: Math.max(...forward) - Math.min(...forward),
        rotation,
        cameraBearing,
      },
    ];
  });
}
