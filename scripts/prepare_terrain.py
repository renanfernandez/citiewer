"""Download a small, reproducible Terrarium DEM extract and prepare a local sampler.

Requires Pillow. PNGs are served directly to MapLibre; the exact same decoded
samples are stored as little-endian float32 for Three.js. No runtime API keys.
"""
from array import array
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import sys
import urllib.request

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "public" / "data" / "terrain"
ZOOM = 13
TILE_SIZE = 256
COVERAGE = (-46.250, -23.340, -46.205, -23.300)
CITY_BOUNDS = (-46.233, -23.325, -46.221, -23.314)
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def tile_position(lon, lat):
    return ((lon + 180) / 360 * 2**ZOOM,
            (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2**ZOOM)


def download(tile):
    x, y = tile
    path = DEST / str(ZOOM) / str(x) / f"{y}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    source = URL.format(z=ZOOM, x=x, y=y)
    if not path.exists():
        request = urllib.request.Request(source, headers={"User-Agent": "SantaIsabelMiniature/0.1"})
        with urllib.request.urlopen(request, timeout=60) as response:
            content = response.read()
        path.write_bytes(content)
    with Image.open(path) as image:
        assert image.size == (TILE_SIZE, TILE_SIZE), f"Invalid DEM tile: {path}"
        pixels = image.convert("RGB").tobytes()
    heights = [pixels[i] * 256 + pixels[i+1] + pixels[i+2] / 256 - 32768 for i in range(0, len(pixels), 3)]
    assert all(-500 < h < 3000 for h in heights), f"Invalid local elevations: {path}"
    return x, y, heights, {"x": x, "y": y, "url": source, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def main():
    west, south, east, north = COVERAGE
    x0, y0 = map(math.floor, tile_position(west, north))
    x1, y1 = map(math.floor, tile_position(east, south))
    width, height = (x1-x0+1)*TILE_SIZE, (y1-y0+1)*TILE_SIZE
    values = array("f", [0]) * (width * height)
    tiles = [(x, y) for y in range(y0, y1+1) for x in range(x0, x1+1)]
    records = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for x, y, samples, record in pool.map(download, tiles):
            for row in range(TILE_SIZE):
                start = ((y-y0)*TILE_SIZE + row) * width + (x-x0)*TILE_SIZE
                values[start:start+TILE_SIZE] = array("f", samples[row*TILE_SIZE:(row+1)*TILE_SIZE])
            records.append(record)
    cw, cs, ce, cn = CITY_BOUNDS
    px0, py0 = tile_position(cw, cn)
    px1, py1 = tile_position(ce, cs)
    city_samples = [values[row*width+col]
                    for row in range(math.floor((py0-y0)*TILE_SIZE), math.ceil((py1-y0)*TILE_SIZE))
                    for col in range(math.floor((px0-x0)*TILE_SIZE), math.ceil((px1-x0)*TILE_SIZE))]
    west = x0/2**ZOOM*360-180
    east = (x1+1)/2**ZOOM*360-180
    north = math.degrees(math.atan(math.sinh(math.pi*(1-2*y0/2**ZOOM))))
    south = math.degrees(math.atan(math.sinh(math.pi*(1-2*(y1+1)/2**ZOOM))))
    metadata = {
        "source": "Mapzen / Tilezen Terrain Tiles",
        "sourceUrl": "https://registry.opendata.aws/terrain-tiles/",
        "attribution": "Terrain Tiles / Mapzen · SRTM, GMTED2010 courtesy of USGS",
        "licenseUrl": "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
        "retrievedAt": datetime.now(timezone.utc).isoformat(),
        "zoom": ZOOM, "tileSize": TILE_SIZE, "tileX": x0, "tileY": y0,
        "width": width, "height": height, "bounds": [west, south, east, north],
        "encoding": "float32-le", "samplesUrl": "/data/terrain/elevations.bin",
        "tileUrl": "/data/terrain/{z}/{x}/{y}.png",
        "pixelSizeMetersAtCenter": round(40075016.686*math.cos(math.radians(-23.3195))/(2**ZOOM*TILE_SIZE), 2),
        "cityMinElevation": round(min(city_samples), 2),
        "cityMaxElevation": round(max(city_samples), 2),
        "tiles": records,
    }
    if sys.byteorder != "little": values.byteswap()
    (DEST / "elevations.bin").write_bytes(values.tobytes())
    (DEST / "terrain.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Prepared {len(tiles)} DEM tiles, {width}x{height} samples. Center range: {metadata['cityMinElevation']}–{metadata['cityMaxElevation']} m.")


if __name__ == "__main__":
    main()
