import type maplibregl from "maplibre-gl";
import { lightingLook } from "./appearance.ts";

export function surfaceGrain(vegetation = false) {
  const size = 64,
    data = new Uint8Array(size * size * 4);
  let seed = vegetation ? 231 : 97;
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    const noise = ((seed >>> 24) / 255 - 0.5) * 30;
    data.set(
      vegetation
        ? [105 + noise, 122 + noise, 87 + noise, 255]
        : [111 + noise, 119 + noise, 116 + noise, 255],
      i * 4,
    );
  }
  return { width: size, height: size, data };
}

export function applyMapLook(map: maplibregl.Map, afternoon: boolean) {
  const look = lightingLook(afternoon);
  const paint = (layer: string, property: string, value: unknown) => {
    if (map.getLayer(layer)) map.setPaintProperty(layer, property, value);
  };
  paint("ground", "background-color", look.map.ground);
  paint("woods", "fill-color", look.map.wood);
  paint("parks", "fill-color", look.map.park);
  paint("sidewalks", "fill-color", look.map.pavement);
  paint("curbs", "fill-color", look.map.curb);
  paint("water-bank", "fill-color", look.map.bank);
  paint("water", "fill-color", look.map.water);
  paint("roads", "fill-color", [
    "case",
    ["in", ["get", "class"], ["literal", ["footway", "steps", "pedestrian"]]],
    look.map.path,
    look.map.road,
  ]);
  paint("road-markings", "fill-color", look.map.markings);
  paint("terrain-shading", "hillshade-shadow-color", look.map.shade);
  paint("terrain-shading", "hillshade-highlight-color", look.map.highlight);
  paint(
    "terrain-shading",
    "hillshade-illumination-direction",
    look.hillshadeDirection,
  );
}
