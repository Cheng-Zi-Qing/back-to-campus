import hashlib
import io
import json
import math
import sys
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import laspy
import numpy as np
from PIL import Image

from downloads import download, kept
from geo import mercator
from map_query import is_whole, map_queries, merged, snapshot_needed
from osm_api import drawn_elements

LIDAR = "https://s3-us-west-2.amazonaws.com/usgs-lidar-public"
IMAGERY = "https://planetarycomputer.microsoft.com/api/data/v1/item/bbox"
OVERPASS = "https://overpass-api.de/api/interpreter"
WANTED_POINTS_PER_SQUARE_METER = 5
IMAGE_TILES = (3, 3)
IMAGE_TILE_PIXELS = 1600
TILES_AT_ONCE = 3
POINT_FILES_AT_ONCE = 8


def snapshot(bounds, date, target):
    def answer(kind, query):
        def ask():
            return download(OVERPASS, urllib.parse.urlencode({"data": query}).encode(), is_whole)

        content = kept(target.parent / "osm", f"{hashlib.sha256(query.encode()).hexdigest()[:12]}_{kind}.json", ask)
        print(f"osm {kind}", flush=True)
        return json.loads(content)

    return merged([answer(kind, query) for kind, query in map_queries(bounds, date).items()])


def current_map(bounds):
    return {"osm3s": {"timestamp_osm_base": f"current map of {datetime.now(UTC):%Y-%m-%d}"}, "elements": drawn_elements(bounds)}


def fetch_osm(bounds, date, target):
    try:
        found = snapshot(bounds, date, target) if date else current_map(bounds)
    except RuntimeError as failure:
        if not date:
            raise
        print(f"the map of {date} is not available ({failure}); using the current map", flush=True)
        found = current_map(bounds)
    if not found["elements"]:
        raise RuntimeError("no map elements returned")
    target.write_text(json.dumps(found))
    return f"osm {len(found['elements'])} elements, {found['osm3s']['timestamp_osm_base']}"


def fetch_aerial(bounds, item, target):
    columns, rows = IMAGE_TILES
    width, height = (bounds["east"] - bounds["west"]) / columns, (bounds["north"] - bounds["south"]) / rows

    def tile(spot):
        column, row = spot
        west, north = bounds["west"] + column * width, bounds["north"] - row * height
        url = (f"{IMAGERY}/{west},{north - height},{west + width},{north}/{IMAGE_TILE_PIXELS}x{IMAGE_TILE_PIXELS}.png"
               f"?collection=naip&item={item}&assets=image&asset_bidx=image%7C1%2C2%2C3")
        name = f"{item}_{west:.6f}_{north:.6f}_{width:.6f}x{height:.6f}.png"
        return spot, Image.open(io.BytesIO(kept(target.parent / "tiles", name, lambda: download(url)))).convert("RGB").resize((IMAGE_TILE_PIXELS, IMAGE_TILE_PIXELS))

    mosaic = Image.new("RGB", (columns * IMAGE_TILE_PIXELS, rows * IMAGE_TILE_PIXELS))
    with ThreadPoolExecutor(TILES_AT_ONCE) as pool:
        for (column, row), image in pool.map(tile, [(c, r) for c in range(columns) for r in range(rows)]):
            mosaic.paste(image, (column * IMAGE_TILE_PIXELS, row * IMAGE_TILE_PIXELS))
    mosaic.save(target, quality=90)
    return f"aerial {mosaic.size}"


def fetch_lidar(bounds, survey, target):
    base = f"{LIDAR}/{survey}"
    (x0, y0), (x1, y1) = mercator(bounds["west"], bounds["south"]), mercator(bounds["east"], bounds["north"])
    cube = json.loads(download(f"{base}/ept.json"))["bounds"]

    def overlaps(key):
        depth, column, row, _ = map(int, key.split("-"))
        side = (cube[3] - cube[0]) / 2**depth
        x, y = cube[0] + column * side, cube[1] + row * side
        return x < x1 and x + side > x0 and y < y1 and y + side > y0

    counts, pending = {}, ["0-0-0-0"]
    with ThreadPoolExecutor(POINT_FILES_AT_ONCE) as pool:
        while pending:
            pages = pool.map(lambda key: json.loads(download(f"{base}/ept-hierarchy/{key}.json")), pending)
            pending = []
            for page in pages:
                for key, count in page.items():
                    if overlaps(key):
                        pending += [key] if count == -1 else []
                        counts.update({key: count} if count > 0 else {})
        area = (x1 - x0) * (y1 - y0) * math.cos(math.radians(bounds["south"])) ** 2
        by_depth = {}
        for key, count in counts.items():
            depth = int(key.split("-")[0])
            by_depth[depth] = by_depth.get(depth, 0) + count
        total, deepest = 0, max(by_depth)
        for depth in sorted(by_depth):
            total += by_depth[depth]
            if total / area >= WANTED_POINTS_PER_SQUARE_METER:
                deepest = depth
                break
        print("points by depth", dict(sorted(by_depth.items())), "using depth", deepest, flush=True)

        def points(key):
            cloud = laspy.read(io.BytesIO(kept(target.parent / "points" / survey, f"{key}.laz", lambda: download(f"{base}/ept-data/{key}.laz"))))
            x, y = np.asarray(cloud.x), np.asarray(cloud.y)
            inside = (x >= x0) & (x <= x1) & (y >= y0) & (y <= y1)
            return np.c_[x[inside] - x0, y[inside] - y0, np.asarray(cloud.z)[inside], np.asarray(cloud.classification)[inside]].astype("f4")

        merged = np.concatenate(list(pool.map(points, [key for key in counts if int(key.split("-")[0]) <= deepest])))
    np.save(target, merged)
    return f"lidar {len(merged)} points, {len(merged) / area:.1f} per square metre"


def main(school_id, wanted):
    root = Path(__file__).resolve().parent.parent
    school = json.loads((root / "schools" / school_id / "school.json").read_text())
    raw = root / "data/raw" / school_id
    raw.mkdir(parents=True, exist_ok=True)
    scope = json.loads((root / "schools" / school_id / "scope.json").read_text())
    bounds, sources = scope["dataBounds"], school["sources"]
    jobs = {"osm": lambda: fetch_osm(bounds, snapshot_needed(sources.get("mapDate"), datetime.now(UTC)), raw / "osm.json"),
            "aerial": lambda: fetch_aerial(bounds, sources["aerialItem"], raw / "aerial.jpg"),
            "lidar": lambda: fetch_lidar(bounds, sources["lidarSurvey"], raw / "lidar.npy")}
    for name in wanted or jobs:
        print(jobs[name](), flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
