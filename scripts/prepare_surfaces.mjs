import buffer from "@turf/buffer";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const EARTH_RADIUS = 6371008.8;
export function distanceMeters(a, b) {
  const lat = (((a[1] + b[1]) / 2) * Math.PI) / 180;
  return (
    Math.hypot(
      (((b[0] - a[0]) * Math.PI) / 180) * Math.cos(lat),
      ((b[1] - a[1]) * Math.PI) / 180,
    ) * EARTH_RADIUS
  );
}

export function bufferedSurface(feature, surface, width) {
  const polygon = buffer(feature, width / 2, { units: "meters", steps: 8 });
  if (!polygon) throw new Error(`Invalid surface: ${feature.id} / ${surface}`);
  return {
    ...polygon,
    id: `${feature.id}-${surface}`,
    properties: {
      ...feature.properties,
      surface,
      widthMeters: width,
      sourceId: feature.id,
    },
  };
}

function sliceLine(coordinates, start, end) {
  const output = [];
  let traversed = 0;
  for (let i = 1; i < coordinates.length; i++) {
    const a = coordinates[i - 1],
      b = coordinates[i],
      length = distanceMeters(a, b);
    if (length < 0.0001) continue;
    if (traversed + length >= start && traversed <= end) {
      const point = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const from = Math.max(0, (start - traversed) / length),
        to = Math.min(1, (end - traversed) / length);
      if (to > from) {
        if (!output.length) output.push(point(from));
        output.push(point(to));
      }
    }
    traversed += length;
    if (traversed > end) break;
  }
  return output;
}

export function prepareSurfaces(context) {
  const features = [];
  for (const feature of context.features) {
    if (feature.geometry.type !== "LineString") continue;
    const { kind, width } = feature.properties;
    if (kind === "road") {
      features.push(
        bufferedSurface(feature, "curb", width + 3.6),
        bufferedSurface(feature, "sidewalk", width + 3),
        bufferedSurface(feature, "road", width),
      );
      if (["primary", "tertiary"].includes(feature.properties.class)) {
        const coords = feature.geometry.coordinates;
        const length = coords
          .slice(1)
          .reduce((sum, p, i) => sum + distanceMeters(coords[i], p), 0);
        for (let start = 1.5; start + 3 <= length; start += 8) {
          const coordinates = sliceLine(coords, start, start + 3);
          if (coordinates.length > 1) {
            const dash = {
              ...feature,
              id: `${feature.id}-dash-${start}`,
              geometry: { type: "LineString", coordinates },
            };
            features.push(bufferedSurface(dash, "marking", 0.18));
          }
        }
      }
    } else if (kind === "water") {
      features.push(
        bufferedSurface(feature, "bank", width + 3),
        bufferedSurface(feature, "water", width),
      );
    }
  }
  return { type: "FeatureCollection", features };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const source = new URL("../public/data/context.json", import.meta.url);
  const surfaces = prepareSurfaces(JSON.parse(readFileSync(source, "utf8")));
  writeFileSync(
    new URL("../public/data/surfaces.json", import.meta.url),
    JSON.stringify(surfaces, (_, v) =>
      typeof v === "number" ? Math.round(v * 1e9) / 1e9 : v,
    ),
  );
  console.log(
    `Prepared ${surfaces.features.length} fixed-width surface polygons in meters.`,
  );
}
