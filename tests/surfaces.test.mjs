import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  bufferedSurface,
  prepareSurfaces,
  distanceMeters,
} from "../scripts/prepare_surfaces.mjs";
import { addSurfaceLayers } from "../src/city/surfaceLayers.ts";

const road = {
  type: "Feature",
  id: 1,
  properties: { kind: "road", class: "residential", width: 6 },
  geometry: {
    type: "LineString",
    coordinates: [
      [-46.228, -23.32],
      [-46.227, -23.32],
    ],
  },
};

test("road width is six physical meters, independently of map zoom", () => {
  const surface = bufferedSurface(road, "road", 6);
  const ring = surface.geometry.coordinates[0];
  const minLat = Math.min(...ring.map((p) => p[1])),
    maxLat = Math.max(...ring.map((p) => p[1]));
  assert.ok(
    Math.abs(distanceMeters([-46.2275, minLat], [-46.2275, maxLat]) - 6) < 0.02,
  );
  const mercatorY = (lat) =>
    (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;
  const geographicWidth = Math.abs(mercatorY(minLat) - mercatorY(maxLat));
  const streetLength = 0.001 / 360;
  const expectedRatio = geographicWidth / streetLength;
  for (const zoom of [15, 15.5, 16, 16.9, 17.5, 18, 19, 19.5]) {
    const pixelsPerWorld = 512 * 2 ** zoom;
    assert.ok(
      Math.abs(
        (geographicWidth * pixelsPerWorld) / (streetLength * pixelsPerWorld) -
          expectedRatio,
      ) < 1e-12,
    );
  }
});

test("curbs and pavements preserve fixed meter offsets around the asphalt", () => {
  const result = prepareSurfaces({
    type: "FeatureCollection",
    features: [road],
  });
  assert.deepEqual(
    result.features.map((f) => [
      f.properties.surface,
      f.properties.widthMeters,
    ]),
    [
      ["curb", 9.6],
      ["sidewalk", 9],
      ["road", 6],
    ],
  );
});

test("water and markings are also physical polygons instead of pixel-width lines", () => {
  const water = {
    ...road,
    id: 2,
    properties: { kind: "water", width: 5, class: "" },
  };
  const main = {
    ...road,
    id: 3,
    properties: { kind: "road", width: 12, class: "primary" },
  };
  const result = prepareSurfaces({
    type: "FeatureCollection",
    features: [water, main],
  });
  assert.equal(
    result.features.find((f) => f.properties.surface === "water").properties
      .widthMeters,
    5,
  );
  const markings = result.features.filter(
    (f) => f.properties.surface === "marking",
  );
  assert.ok(markings.length > 5);
  assert.ok(markings.every((f) => f.properties.widthMeters === 0.18));
});

test("rendered surface layers cannot change geometry width with camera zoom", () => {
  const layers = [],
    sources = [];
  addSurfaceLayers(
    { addLayer: (l) => layers.push(l), addSource: (id, s) => sources.push(s) },
    { type: "FeatureCollection", features: [] },
  );
  assert.ok(layers.length >= 7);
  assert.ok(layers.every((l) => l.type === "fill"));
  assert.ok(
    layers.every(
      (l) =>
        !JSON.stringify(l.paint).includes("zoom") && !("line-width" in l.paint),
    ),
  );
  assert.equal(sources[0].tolerance, 0);
  assert.ok(sources[0].maxzoom >= 20);
});

test("local surface extract preserves every mapped road and has finite closed rings", () => {
  const surfaces = JSON.parse(
    readFileSync(
      new URL("../public/data/surfaces.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(
    surfaces.features.filter((f) => f.properties.surface === "road").length,
    199,
  );
  assert.equal(
    new Set(surfaces.features.map((f) => f.id)).size,
    surfaces.features.length,
  );
  for (const f of surfaces.features) {
    const polygons =
      f.geometry.type === "Polygon"
        ? [f.geometry.coordinates]
        : f.geometry.coordinates;
    for (const polygon of polygons)
      for (const ring of polygon) {
        assert.ok(ring.length >= 4);
        assert.deepEqual(ring[0], ring.at(-1));
        assert.ok(ring.flat().every(Number.isFinite));
      }
  }
});
