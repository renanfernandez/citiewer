import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  TerrainModel,
  lngLatToMercator,
  type TerrainMetadata,
} from "../src/city/terrain.ts";

const metadata: TerrainMetadata = {
  source: "fixture",
  sourceUrl: "",
  attribution: "",
  licenseUrl: "",
  zoom: 0,
  tileSize: 2,
  tileX: 0,
  tileY: 0,
  width: 2,
  height: 2,
  bounds: [-180, -85, 180, 85],
  encoding: "float32-le",
  samplesUrl: "",
  tileUrl: "",
  pixelSizeMetersAtCenter: 1,
  cityMinElevation: 0,
  cityMaxElevation: 30,
};

test("bilinear elevation interpolation retains corners and blends slopes", () => {
  const terrain = new TerrainModel(metadata, new Float32Array([0, 10, 20, 30]));
  assert.equal(terrain.atMercator(0, 0), 0);
  assert.equal(terrain.atMercator(0.5, 0.5), 30);
  assert.equal(terrain.atMercator(0.25, 0.25), 15);
  assert.equal(terrain.atMercator(0.25, 0), 5);
});

test("tile seams use samples from both tiles instead of clamping at the seam", () => {
  const terrain = new TerrainModel(
    { ...metadata, zoom: 1, width: 4 },
    new Float32Array([0, 10, 20, 30, 0, 10, 20, 30]),
  );
  assert.equal(terrain.atMercator(0.375, 0), 15);
  assert.equal(terrain.atMercator(0.5, 0), 20);
  assert.equal(terrain.atMercator(0.625, 0), 25);
});

test("invalid and non-finite DEMs fail instead of silently producing flat terrain", () => {
  assert.throws(() => new TerrainModel(metadata, new Float32Array(3)));
  assert.throws(
    () => new TerrainModel(metadata, new Float32Array([0, NaN, 1, 2])),
  );
  assert.throws(
    () =>
      new TerrainModel(
        { ...metadata, encoding: "unknown" },
        new Float32Array(4),
      ),
  );
});

test("Mercator conversion follows geographic north and matches known origin", () => {
  assert.deepEqual(lngLatToMercator(0, 0), [0.5, 0.5]);
  assert.ok(
    lngLatToMercator(-46.227, -23.31)[1] < lngLatToMercator(-46.227, -23.32)[1],
  );
});

test("local extract covers every building and its foundation clears the hillside", () => {
  const root = new URL("../public/data/", import.meta.url);
  const actual = JSON.parse(
    readFileSync(new URL("terrain/terrain.json", root), "utf8"),
  );
  const raw = readFileSync(new URL("terrain/elevations.bin", root));
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const samples = Float32Array.from({ length: raw.byteLength / 4 }, (_, i) =>
    view.getFloat32(i * 4, true),
  );
  const terrain = new TerrainModel(actual, samples);
  const buildings = JSON.parse(
    readFileSync(new URL("buildings.json", root), "utf8"),
  );
  const [west, south, east, north] = actual.bounds;
  for (const building of buildings.features) {
    const polygons =
      building.geometry.type === "Polygon"
        ? [building.geometry.coordinates]
        : building.geometry.coordinates;
    for (const polygon of polygons) {
      const base = terrain.foundationElevation(polygon);
      for (const [lon, lat] of polygon[0]) {
        assert.ok(lon >= west && lon <= east && lat >= south && lat <= north);
        const h = terrain.atLngLat(lon, lat);
        assert.ok(h > 600 && h < 800);
        assert.ok(base >= h - 0.00001);
      }
    }
  }
  assert.ok(actual.cityMaxElevation - actual.cityMinElevation > 60);
});
