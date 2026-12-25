"""Grass on the ground: judged only where the aerial shows the ground itself, never from a tree crown or a shadow."""
import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from ground_plan import Canvas, contours, simplify
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
PER_METER = 2
EDGE_VALUE = 128
CROWN_MARGIN = 1.5
COLOR_BLUR = 2.2
GREEN_EXCESS, BRIGHTEST_GREEN = 0.055, 178
BROWN_SHARE = 0.24
DARKEST_GROUND, DARKEST_PAVING = 78, 118
SMALLEST_LAWN_IN_SIGHT, SMALLEST_PAVING_IN_SIGHT = 10, 80
DEEP_IN_A_WOOD = 6
LARGEST_DOUBT = 400
SMALLEST_REPORT = 6
LEAST_SEEN = 0.3
LEAST_LEAFY = 0.5
WIDER_THAN_A_STREET_TREE = 4
SMALLEST_FAULT, CLEARLY_WRONG = 40, 0.2
PICTURE_REACH = (90, 70)
PICTURED = 8
TINT, LAWN_TINT, DOUBT_TINT = 0.6, (0, 100, 0), (255, 0, 0)
THINNEST_HALF = 2
EDGE_TOLERANCE = 0.9
WET_MARGIN = 0.4
SHOWN = 25
USAGE = "usage: pnpm lawns <school> [<folder for pictures> [<x,z> ...]]"


@dataclass(frozen=True)
class Doubt:
    x: int
    z: int
    size: float
    seen: float


def crowns_on(site, shape, trees):
    picture = Image.new("L", shape[::-1])
    draw = ImageDraw.Draw(picture)
    for tree in trees:
        reach = (tree["crownRadius"] + CROWN_MARGIN) * PER_METER
        x, z = (tree["x"] - site.west) * PER_METER, (tree["z"] - site.north) * PER_METER
        draw.ellipse([x - reach, z - reach, x + reach, z + reach], fill=1)
    return np.asarray(picture) > 0


def ground_colors(colors):
    red, green, blue = (ndimage.gaussian_filter(colors[..., channel].astype("f4"), COLOR_BLUR) for channel in range(3))
    brightness = (red + green + blue) / 3
    is_green = ((2 * green - red - blue) / (red + green + blue + 1) > GREEN_EXCESS) & (green < BRIGHTEST_GREEN)
    is_brown = (red - blue >= BROWN_SHARE * brightness) & (brightness > DARKEST_GROUND)
    is_gray = ~is_green & ~is_brown & (brightness > DARKEST_PAVING)
    return {"grass": without_specks(is_green | is_brown, SMALLEST_LAWN_IN_SIGHT), "paving": without_specks(is_gray, SMALLEST_PAVING_IN_SIGHT)}


def without_specks(mask, smallest):
    patches, _ = ndimage.label(mask)
    return mask & (np.bincount(patches.ravel()) >= smallest * PER_METER**2)[patches]


def judged_where_seen(grass, paving, crowns):
    in_sight = (grass | paving) & ~crowns
    if not in_sight.any():
        return ~paving
    nearest = ndimage.distance_transform_edt(~in_sight, return_distances=False, return_indices=True)
    in_a_wood = ndimage.distance_transform_edt(crowns) > DEEP_IN_A_WOOD * PER_METER
    return grass[tuple(nearest)] | in_a_wood


def weighed_pieces(grass, green, leafy):
    pieces, count = ndimage.label(grass)
    index = np.arange(1, count + 1)
    sizes, seen, covered = (ndimage.sum_labels(layer, pieces, index) / PER_METER**2 for layer in (grass, green, leafy))
    half_widths = ndimage.maximum(ndimage.distance_transform_edt(grass), pieces, index) / PER_METER
    is_a_rim = half_widths <= THINNEST_HALF / PER_METER
    is_under_trees = (covered >= LEAST_LEAFY * sizes) & (half_widths >= WIDER_THAN_A_STREET_TREE)
    return pieces, sizes, seen, (sizes <= LARGEST_DOUBT) & (seen < LEAST_SEEN * sizes) & ~is_under_trees, is_a_rim


def without_doubtful(grass, green, leafy):
    pieces, _, _, is_doubtful, _ = weighed_pieces(grass, green, leafy)
    return grass & ~np.append(False, is_doubtful)[pieces]


def without_slivers(grass, taken):
    y, x = np.ogrid[-THINNEST_HALF:THINNEST_HALF + 1, -THINNEST_HALF:THINNEST_HALF + 1]
    return grass & ndimage.binary_opening(grass | taken, x**2 + y**2 <= THINNEST_HALF**2)


def signed_area(outline):
    x, y = np.array(outline).T
    return float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))) / 2


def straight_edges(planted, tolerance=EDGE_TOLERANCE):
    canvas = Canvas(0, 0, math.ceil(planted.shape[1] / PER_METER) + 1, math.ceil(planted.shape[0] / PER_METER) + 1)
    framed = np.pad(planted, 1).astype("f4") - 0.5
    outlines = [(signed_area(outline), simplify(outline, tolerance)) for outline in contours(canvas, framed) if len(outline) > 3]
    picture = Image.new("L", framed.shape[::-1])
    draw = ImageDraw.Draw(picture)
    for area, outline in sorted(outlines, key=lambda sized: -abs(sized[0])):
        if len(outline) > 3:
            draw.polygon([(canvas.column(x), canvas.row(z)) for x, z in outline], fill=int(area > 0))
    return np.asarray(picture)[1:-1, 1:-1] > 0


def doubtful_lawns(site, grass, green, leafy):
    pieces, sizes, seen, is_doubtful, is_a_rim = weighed_pieces(grass, green, leafy)
    windows, found = ndimage.find_objects(pieces), []
    for label in np.flatnonzero(is_doubtful & ~is_a_rim & (sizes >= SMALLEST_REPORT)):
        rows, columns = windows[label]
        row, column = np.nonzero(pieces[rows, columns] == label + 1)
        middle = len(row) // 2
        found.append(Doubt(math.floor((column[middle] + columns.start) / PER_METER + site.west), math.floor((row[middle] + rows.start) / PER_METER + site.north), float(sizes[label]), float(seen[label] / sizes[label])))
    return sorted(found, key=lambda doubt: -doubt.size)


def picture_at(site, colors, layers, spot):
    (x, z), (reach_x, reach_z) = spot, PICTURE_REACH
    columns, rows = (slice(max(0, int(at - reach - edge) * PER_METER), max(0, int(at + reach - edge) * PER_METER)) for at, reach, edge in ((x, reach_x, site.west), (z, reach_z, site.north)))
    marked = colors[rows, columns].copy()
    lawn = layers["grass"][rows, columns]
    marked[lawn] = np.clip(marked[lawn] * TINT + np.array(LAWN_TINT), 0, 255)
    marked[layers["doubtful"][rows, columns]] = DOUBT_TINT
    return Image.fromarray(np.concatenate([colors[rows, columns], marked], axis=1))


def save_pictures(folder, pictures):
    folder.mkdir(parents=True, exist_ok=True)
    for (x, z), picture in pictures:
        picture.save(folder / f"lawn_{x}_{z}.jpg", quality=88)
        print(f"  {folder / f'lawn_{x}_{z}.jpg'}: aerial left, ours right, grass green, doubtful grass red")


def main(school_id, folder=None, *spots):
    from survey import Site, aerial_colors
    published = ROOT / "public" / "schools" / school_id
    school, scope = (json.loads((ROOT / "schools" / school_id / name).read_text()) for name in ("school.json", "scope.json"))
    summary = json.loads((published / "map.json").read_text())
    site = Site(school, scope)
    colors = aerial_colors(site, school, scope, ROOT)
    in_sight = ground_colors(colors)
    crowns = crowns_on(site, colors.shape[:2], summary["trees"])
    green, leafy = judged_where_seen(**in_sight, crowns=crowns), in_sight["grass"] | crowns
    hard = (np.asarray(Image.open(published / "ground.png")) >= EDGE_VALUE).any(axis=2)
    ground = np.fromfile(published / "terrain.i16", "<i2").reshape(site.depth, site.width) / 100
    wet = (ground < summary["waterLevel"] + WET_MARGIN).repeat(PER_METER, 0).repeat(PER_METER, 1)
    known = site.raster([building["ring"] for building in summary["buildings"]] + [area["ring"] for area in school.get("plantedAreas", [])], PER_METER)
    grass = without_slivers(~hard & ~wet & ~known, known)
    doubts = doubtful_lawns(site, grass, green, leafy)
    faults = [doubt for doubt in doubts if doubt.size >= SMALLEST_FAULT and doubt.seen < CLEARLY_WRONG]
    print(f"{len(doubts)} pieces of grass, {sum(doubt.size for doubt in doubts):.0f} m2, where the ground in sight is paving; {len(faults)} are faults: {SMALLEST_FAULT} m2 or more and less than {CLEARLY_WRONG:.0%} right")
    for doubt in doubts[:SHOWN]:
        print(f"  {doubt.size:4.0f} m2 at {doubt.x},{doubt.z}: {doubt.seen:.0%} of it agrees with the aerial")
    if folder is not None:
        places = [tuple(map(int, spot.split(","))) for spot in spots] or [(doubt.x, doubt.z) for doubt in doubts[:PICTURED]]
        layers = {"grass": grass, "doubtful": grass & ~without_doubtful(grass, green, leafy)}
        save_pictures(Path(folder), [(spot, picture_at(site, colors, layers, spot)) for spot in places])
    if faults:
        raise SystemExit("NOT PASSED: look at each on the satellite picture or Street View; real grass goes into plantedAreas, paving into pavedAreas, with the evidence")
    print("PASSED")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(USAGE)
    main(*sys.argv[1:])
