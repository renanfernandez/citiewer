"""Reproduce the central Santa Isabel coverage comparison from downloaded extracts."""
import collections
import html
import json
import math
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
BBOX = (-46.233, -23.325, -46.221, -23.314)

def load(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))["features"]

osm = ET.parse(ROOT / "santa-isabel-osm.osm").getroot()
nodes = {e.attrib["id"]: (float(e.attrib["lon"]), float(e.attrib["lat"])) for e in osm.findall("node")}
ways = [(e.attrib["id"], {t.attrib["k"]: t.attrib["v"] for t in e.findall("tag")}, [nodes[n.attrib["ref"]] for n in e.findall("nd")]) for e in osm.findall("way")]
buildings = load("santa-isabel-overture-buildings.geojson")
places = load("santa-isabel-overture-places.geojson")
segments = load("santa-isabel-overture-segments.geojson")
osm_buildings = [(i, t, p) for i, t, p in ways if "building" in t and len(p) >= 4 and p[0] == p[-1]]
tags = [{t.attrib["k"]: t.attrib["v"] for t in e.findall("tag")} for e in osm]
summary = {
    "bbox_west_south_east_north": BBOX,
    "scope": "Geographic rectangle around the center; not an official Centro neighborhood boundary. Border-crossing features may extend beyond it.",
    "overture_release": json.loads((ROOT / "santa-isabel-overture-buildings.geojson.state").read_text())["last_release"],
    "overture_buildings": len(buildings),
    "overture_buildings_with_height": sum(x["properties"].get("height") is not None for x in buildings),
    "overture_buildings_with_num_floors": sum(x["properties"].get("num_floors") is not None for x in buildings),
    "overture_building_sources": dict(collections.Counter(s["dataset"] for x in buildings for s in x["properties"]["sources"])),
    "overture_places": len(places),
    "overture_road_segments": sum(x["properties"].get("subtype") == "road" for x in segments),
    "osm_building_polygons": len(osm_buildings),
    "osm_building_points": sum(e.tag == "node" and any(t.attrib["k"] == "building" for t in e.findall("tag")) for e in osm),
    "osm_buildings_with_height_or_levels": sum("height" in t or "building:levels" in t for _, t, _ in osm_buildings),
    "osm_highway_ways": sum("highway" in t for _, t, _ in ways),
    "osm_highway_ways_with_width": sum("highway" in t and "width" in t for _, t, _ in ways),
    "osm_amenities": sum("amenity" in t for t in tags),
    "osm_shops": sum("shop" in t for t in tags),
    "osm_parks": sum(t.get("leisure") == "park" for t in tags),
}
(ROOT / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

w, s, e, n = BBOX
scale = 510 / ((e-w) * math.cos(math.radians((s+n)/2)))
height = (n-s) * scale
def point(p):
    return ((p[0]-w) * math.cos(math.radians((s+n)/2)) * scale, (n-p[1])*scale)
def path(coords):
    return "M" + "L".join(f"{x:.2f},{y:.2f}" for x,y in map(point, coords))
def rings(geometry):
    if geometry["type"] == "Polygon": return geometry["coordinates"]
    if geometry["type"] == "MultiPolygon": return [r for p in geometry["coordinates"] for r in p]
    return []

out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="1180" height="{height+185:.0f}" viewBox="0 0 1180 {height+185:.0f}">', '<rect width="100%" height="100%" fill="#f8fafc"/>', '<g font-family="Arial,sans-serif" fill="#172033">', '<text x="40" y="35" font-size="23" font-weight="bold">Centro de Santa Isabel: cobertura de construções</text>', '<text x="40" y="61" font-size="14">Mesmo recorte de aproximadamente 1,5 km². Norte para cima. Alturas não disponíveis.</text>', f'<defs><clipPath id="area"><rect width="510" height="{height:.2f}"/></clipPath></defs>']
for ox, title, mode in [(40, "OpenStreetMap · 8 contornos", "osm"), (630, "Overture · 3.549 contornos", "overture")]:
    out += [f'<text x="{ox}" y="95" font-size="18" font-weight="bold">{html.escape(title)}</text>', f'<g transform="translate({ox},110)" clip-path="url(#area)">', f'<rect width="510" height="{height:.2f}" fill="#e8edf0"/>']
    for _, t, coords in ways:
        if t.get("leisure") == "park" or t.get("natural") == "wood":
            out.append(f'<path d="{path(coords)}Z" fill="#c8ddc6"/>')
        if "waterway" in t:
            out.append(f'<path d="{path(coords)}" fill="none" stroke="#77b8d1" stroke-width="2"/>')
        if "highway" in t:
            out.append(f'<path d="{path(coords)}" fill="none" stroke="#fff" stroke-width="3"/>')
    if mode == "osm":
        for _, _, coords in osm_buildings:
            out.append(f'<path d="{path(coords)}Z" fill="#bd6a33" stroke="#633a21" stroke-width="0.4"/>')
    else:
        for feature in buildings:
            d = "".join(path(r) + "Z" for r in rings(feature["geometry"]))
            out.append(f'<path d="{d}" fill="#bd6a33" stroke="#633a21" stroke-width="0.25" fill-rule="evenodd"/>')
    out.append('</g>')
out += [f'<text x="40" y="{height+143:.0f}" font-size="13">Laranja: construções · Branco: vias OSM · Verde: parques e mata OSM · Azul: cursos d’água OSM</text>', f'<text x="40" y="{height+166:.0f}" font-size="12">Fontes: © OpenStreetMap contributors / ODbL; Overture 2026-12-16.0 (Google Open Buildings, Microsoft ML Buildings e OSM).</text>', '</g></svg>']
(ROOT / "coverage.svg").write_text("\n".join(out), encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False, indent=2))
