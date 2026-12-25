"""Find sudden drops in the published ground that no wall explains, and trace the line of one of them."""
import json
import sys
from dataclasses import dataclass
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from PIL import Image, ImageDraw
from retaining import stations_along
from scipy import ndimage
from tiers import simplify

ROOT = Path(__file__).resolve().parent.parent
STEEP = 1.0
FEWEST_CELLS = 12
BUILDING_MARGIN = 3
SHORE_RISE, SHORE_MARGIN = 0.6, 5
WALL_REACH = 5
NEAR_LANDMARK = 40
TRACE_TOLERANCE = 0.35
USAGE = "usage: pnpm walls <school> [<west,north,east,south> <level>]"


@dataclass(frozen=True)
class Drop:
    x: int
    z: int
    length: int
    rise: float
    level: float


def steepness(ground):
    return np.hypot(*np.gradient(ground))


def looked_at(site, shape, banks):
    seen = np.zeros(shape, bool)
    for bank in banks:
        seen[int(bank["north"] - site.north):int(bank["south"] - site.north), int(bank["west"] - site.west):int(bank["east"] - site.west)] = True
    return seen


def drops_without_a_wall(site, ground, covered, walls):
    explained = np.zeros(ground.shape, bool)
    for path in walls:
        for x, z in stations_along(path):
            row, column = int(z - site.north), int(x - site.west)
            explained[max(0, row - WALL_REACH):row + WALL_REACH + 1, max(0, column - WALL_REACH):column + WALL_REACH + 1] = True
    labels, _ = ndimage.label((steepness(ground) > STEEP) & ~covered & ~explained, np.ones((3, 3)))
    found = []
    for label, (rows, columns) in enumerate(ndimage.find_objects(labels), 1):
        row, column = np.nonzero(labels[rows, columns] == label)
        if len(row) < FEWEST_CELLS:
            continue
        row, column = row + rows.start, column + columns.start
        middle = len(row) // 2
        around = ground[max(0, row[middle] - 2):row[middle] + 3, max(0, column[middle] - 2):column[middle] + 3]
        found.append(Drop(int(column[middle] + site.west), int(row[middle] + site.north), int(np.hypot(np.ptp(row), np.ptp(column))) + 1, float(np.ptp(around)), float(np.median(ground[row, column]))))
    return sorted(found, key=lambda drop: -drop.length * drop.rise)


def crossings(ground, level):
    high = ground > level
    for row, column in np.argwhere(high[:, :-1] != high[:, 1:]):
        a, b = ground[row, column], ground[row, column + 1]
        yield (column + (level - a) / (b - a), row), ((row - 1, column), (row, column))
    for row, column in np.argwhere(high[:-1] != high[1:]):
        a, b = ground[row, column], ground[row + 1, column]
        yield (column, row + (level - a) / (b - a)), ((row, column - 1), (row, column))


def traced_level(site, ground, box, level):
    west, north, east, south = box
    window = ground[int(north - site.north):int(south - site.north), int(west - site.west):int(east - site.west)]
    beside = {}
    for spot, squares in crossings(window, level):
        for square in squares:
            beside.setdefault(square, []).append(spot)
    links = {}
    for spots in beside.values():
        for a, b in zip(spots[::2], spots[1::2]):
            links.setdefault(a, []).append(b)
            links.setdefault(b, []).append(a)
    chains = []
    while links:
        start = next((spot for spot, others in links.items() if len(others) == 1), next(iter(links)))
        chain, spot = [start], start
        while spot is not None:
            others = links.pop(spot, [])
            spot = next((other for other in others if other in links), None)
            chain += [spot] if spot is not None else []
        chains.append(chain)
    longest = max(chains, key=len, default=[])
    return [[round(float(x + west + 0.5), 1), round(float(z + north + 0.5), 1)] for x, z in longest]


def covered_cells(summary, site, ground):
    picture = Image.new("L", ground.shape[::-1])
    draw = ImageDraw.Draw(picture)
    for building in summary["buildings"]:
        draw.polygon([(x - site.west, z - site.north) for x, z in building["ring"]], fill=1)
    shore = ndimage.binary_dilation(ground < summary["waterLevel"] + SHORE_RISE, iterations=SHORE_MARGIN)
    return ndimage.binary_dilation(np.asarray(picture) > 0, iterations=BUILDING_MARGIN) | shore


def far_from_landmarks(summary, site, shape):
    picture = Image.new("L", shape[::-1], 1)
    draw = ImageDraw.Draw(picture)
    for building in summary["buildings"]:
        if building["isLandmark"]:
            draw.polygon([(x - site.west, z - site.north) for x, z in building["ring"]], fill=0)
    return ndimage.distance_transform_edt(np.asarray(picture)) > NEAR_LANDMARK


def main(school_id, box=None, level=None):
    published = ROOT / "public" / "schools" / school_id
    summary = json.loads((published / "map.json").read_text())
    school = json.loads((ROOT / "schools" / school_id / "school.json").read_text())
    area = summary["areaMeters"]
    site = SimpleNamespace(west=area["west"], north=area["north"])
    ground = np.fromfile(published / "terrain.i16", "<i2").reshape(area["south"] - area["north"], area["east"] - area["west"]) / 100
    if box is not None:
        print(json.dumps(simplify(traced_level(site, ground, tuple(map(float, box.split(","))), float(level)), TRACE_TOLERANCE)))
        return
    covered = covered_cells(summary, site, ground) | far_from_landmarks(summary, site, ground.shape) | looked_at(site, ground.shape, school.get("steepBanks", []))
    drops = drops_without_a_wall(site, ground, covered, [wall["path"] for wall in school.get("retainingWalls", [])])
    print(f"{len(drops)} sudden drops near landmarks without a wall; look at each on Street View: a wall goes into retainingWalls, anything else into steepBanks with the reason")
    for drop in drops:
        print(f"  {drop.length:4d} m long, {drop.rise:.1f} m high at {drop.x},{drop.z}; middle height {drop.level:.1f}")


if __name__ == "__main__":
    if len(sys.argv) not in (2, 4):
        raise SystemExit(USAGE)
    main(*sys.argv[1:])
