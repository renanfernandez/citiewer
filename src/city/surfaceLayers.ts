import type maplibregl from "maplibre-gl";
import type { Surfaces } from "../types";

export function addSurfaceLayers(map: maplibregl.Map, surfaces: Surfaces) {
  map.addSource("surfaces", {
    type: "geojson",
    data: surfaces,
    tolerance: 0,
    maxzoom: 20,
  });
  for (const [id, surface, color] of [
    ["water-bank", "bank", "#c6d2b8"],
    ["water", "water", "#84aba6"],
    ["curbs", "curb", "#aaa99a"],
    ["sidewalks", "sidewalk", "#f3eddf"],
    ["roads", "road", "#afb2a6"],
  ]) {
    map.addLayer({
      id,
      type: "fill",
      source: "surfaces",
      filter: ["==", ["get", "surface"], surface],
      paint: { "fill-color": color },
    });
  }
  map.addLayer({
    id: "asphalt-grain",
    type: "fill",
    source: "surfaces",
    filter: ["==", ["get", "surface"], "road"],
    paint: { "fill-pattern": "road-grain", "fill-opacity": 0.055 },
  });
  map.addLayer({
    id: "road-markings",
    type: "fill",
    source: "surfaces",
    filter: ["==", ["get", "surface"], "marking"],
    paint: { "fill-color": "#ece7ce", "fill-opacity": 0.75 },
  });
}
