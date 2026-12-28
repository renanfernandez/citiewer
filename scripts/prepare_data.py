"""Prepare the downloaded geographic data; never fetch data at runtime."""
import hashlib
import json
import re
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "research" / "santa-isabel"
DEST = ROOT / "public" / "data"
DEST.mkdir(parents=True, exist_ok=True)
osm = ET.parse(SOURCE / "santa-isabel-osm.osm").getroot()
nodes = {e.attrib["id"]: [float(e.attrib["lon"]), float(e.attrib["lat"])] for e in osm.findall("node")}
osm_tags = {f"{e.tag[0]}{e.attrib['id']}": {t.attrib['k']: t.attrib['v'] for t in e.findall('tag')} for e in osm if 'id' in e.attrib}
ways = []
landmarks = []
for e in osm:
    tags = {t.attrib["k"]: t.attrib["v"] for t in e.findall("tag")}
    coords = [nodes[n.attrib["ref"]] for n in e.findall("nd")] if e.tag == "way" else []
    if e.tag == "way" and len(coords) > 1:
        kind = "road" if "highway" in tags else "water" if "waterway" in tags else "park" if tags.get("leisure") == "park" else "wood" if tags.get("natural") == "wood" else None
        if kind:
            road_class = tags.get("highway", "")
            width = {"primary": 12, "primary_link": 8, "tertiary": 9, "residential": 6, "service": 4, "footway": 2, "steps": 2, "pedestrian": 4}.get(road_class, 5)
            properties = {"kind": kind, "name": tags.get("name", ""), "class": road_class, "width": width}
            aliases = [alias.strip() for key in ("alt_name", "official_name", "short_name", "old_name") for alias in tags.get(key, "").split(";") if alias.strip()]
            if aliases:
                properties["aliases"] = sorted(set(aliases))
            ways.append({"type": "Feature", "id": int(e.attrib["id"]), "properties": properties, "geometry": {"type": "Polygon" if kind in ("park", "wood") and coords[0] == coords[-1] else "LineString", "coordinates": [coords] if kind in ("park", "wood") and coords[0] == coords[-1] else coords}})
    name = tags.get("name", "")
    if name in ["Paróquia Santa Isabel", "Prefeitura Municipal de Santa Isabel", "Praça da Bandeira", "Praça dos Expedicionários", "Praca da Igreja Matriz de Santa Isabel"] and (tags.get("leisure") == "park" or tags.get("amenity") in ("townhall", "place_of_worship")):
        ring = coords[:-1] if coords and coords[0] == coords[-1] else coords
        location = nodes[e.attrib["id"]] if e.tag == "node" else [sum(p[k] for p in ring)/len(ring) for k in (0,1)] if ring else None
        if location:
            landmarks.append({"id": e.attrib["id"], "name": name.replace("Praca da Igreja Matriz de Santa Isabel", "Praça da Matriz"), "coordinates": location, "category": "Igreja" if tags.get("amenity") == "place_of_worship" else "Patrimônio público" if tags.get("amenity") == "townhall" else "Praça"})

buildings = json.loads((SOURCE / "santa-isabel-overture-buildings.geojson").read_text(encoding="utf-8"))
for i, f in enumerate(buildings["features"]):
    p = f["properties"]
    seed = int(hashlib.sha256(str(f.get("id", i)).encode()).hexdigest()[:8], 16)
    levels = [1, 1, 1, 2, 2, 2, 3][seed % 7]
    category = p.get("subtype", "residential")
    height = 14 if category == "religious" else 7 if category == "industrial" else levels * 3.1
    f["properties"] = {"name": (p.get("names") or {}).get("primary", ""), "height": height, "levels": levels, "estimated": True, "category": category, "seed": seed, "source": p["sources"][0]["dataset"]}
    for source in p.get("sources", []):
        if source.get("dataset") != "OpenStreetMap":
            continue
        record = re.match(r"([nwr]\d+)", source.get("record_id", ""))
        tags = osm_tags.get(record.group(1), {}) if record else {}
        if tags.get("addr:street"):
            f["properties"]["address"] = {"street": tags["addr:street"], "houseNumber": tags.get("addr:housenumber", ""), "postcode": tags.get("addr:postcode", ""), "source": "OpenStreetMap"}
            break
    f["id"] = i

def compact(obj):
    if isinstance(obj, float): return round(obj, 7)
    if isinstance(obj, list): return [compact(v) for v in obj]
    if isinstance(obj, dict): return {k: compact(v) for k,v in obj.items()}
    return obj

for name, data in [("buildings", buildings), ("context", {"type": "FeatureCollection", "features": ways}), ("landmarks", landmarks)]:
    (DEST / f"{name}.json").write_text(json.dumps(compact(data), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Prepared {len(buildings['features'])} buildings, {len(ways)} context features, {len(landmarks)} landmarks.")
