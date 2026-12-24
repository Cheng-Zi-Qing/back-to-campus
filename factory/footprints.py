import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

FARTHEST_SHIFT = 6
MARGIN = 2
WORTH_REPORTING = {"gain": 0.12, "shift": 2, "covered": 0.8, "spilled": 0.35}
LEAST_CELLS = 40
FINER = 4
ROUGHEST_ROOF = 0.7
STANDING_HEIGHT = 2.2
STANDING, GROUND, ROOF = 1, 2, 6
TIE = 0.02


def drawn(ring, shape):
    image = Image.new("L", (shape[1] * FINER, shape[0] * FINER))
    ImageDraw.Draw(image).polygon([(x * FINER - 0.5, z * FINER - 0.5) for x, z in ring], fill=1)
    return np.asarray(image).reshape(shape[0], FINER, shape[1], FINER).mean((1, 3)) > 0.5


def flat_standing(points, ground, origin):
    column, row = (np.floor(points[:, axis] - start).astype(int) for axis, start in ((0, origin[0]), (2, origin[1])))
    cell = row * ground.shape[1] + column
    size = ground.size
    found = np.bincount(cell, minlength=size)
    count = np.maximum(1, found)
    mean = np.bincount(cell, points[:, 1], size) / count
    spread = np.sqrt(np.maximum(0, np.bincount(cell, points[:, 1].astype("f8") ** 2, size) / count - mean**2))
    height = mean.reshape(ground.shape) - ground
    is_flat = (found.reshape(ground.shape) > 0) & (spread.reshape(ground.shape) < ROUGHEST_ROOF) & (height > STANDING_HEIGHT)
    return ndimage.binary_opening(ndimage.binary_closing(is_flat, iterations=1), iterations=1)


def best_shift(scores):
    top = max(scores.values())
    near = [shift for shift, score in scores.items() if score > top - TIE]
    return min(near, key=lambda shift: (abs(shift[0]) + abs(shift[1]), -scores[shift]))


def fit_of(ring, roof, others):
    return fit_of_mask(drawn(ring, roof.shape), roof, others)


def fit_of_mask(inside, roof, others):
    around = ndimage.binary_dilation(inside, iterations=MARGIN) & ~inside
    free = ~others

    def share(mask, shift):
        moved = np.roll(mask, (shift[1], shift[0]), (0, 1)) & free
        return float((moved & roof).sum() / max(1, moved.sum()))

    steps = range(-FARTHEST_SHIFT, FARTHEST_SHIFT + 1)
    scores = {(dx, dz): share(inside, (dx, dz)) - share(around, (dx, dz)) for dx in steps for dz in steps}
    shift = best_shift(scores)
    return {"covered": share(inside, (0, 0)), "covered after": share(inside, shift), "spilled": share(around, (0, 0)), "shift": shift, "gain": scores[shift] - scores[0, 0]}


def window_around(ring, shape):
    pad = FARTHEST_SHIFT + MARGIN + 1
    (left, top), (right, bottom) = np.floor(ring.min(0)).astype(int) - pad, np.ceil(ring.max(0)).astype(int) + pad
    return None if left < 0 or top < 0 or right > shape[1] or bottom > shape[0] else (slice(top, bottom), slice(left, right))


def fits_of(buildings, roof, origin):
    rings = [np.array(building["ring"]) - origin for building in buildings]
    windows = [window_around(ring, roof.shape) for ring in rings]
    placed = [(number, building, ring - (window[1].start, window[0].start), window) for number, (building, ring, window) in enumerate(zip(buildings, rings, windows), 1) if window]
    taken = np.zeros(roof.shape, "i4")
    for number, _, ring, window in placed:
        taken[window][drawn(ring, taken[window].shape)] = number
    for number, building, ring, window in placed:
        near = taken[window]
        if (near == number).sum() >= LEAST_CELLS:
            yield building, fit_of(ring, roof[window], (near > 0) & (near != number))


def roof_cells(cloud, site):
    origin = (site.west, site.north)
    sorted_roof = cloud[cloud[:, 3] == ROOF]
    if len(sorted_roof) == 0:
        return flat_standing(cloud[cloud[:, 3] == STANDING], ground_under(cloud[cloud[:, 3] == GROUND], (site.depth, site.width), origin), origin)
    counts, _, _ = np.histogram2d(sorted_roof[:, 2], sorted_roof[:, 0], bins=(site.depth, site.width), range=((site.north, site.south), (site.west, site.east)))
    return ndimage.binary_closing(counts > 0, iterations=1)


def ground_under(points, shape, origin):
    edges = ((origin[1], origin[1] + shape[0]), (origin[0], origin[0] + shape[1]))
    count, total = (np.histogram2d(points[:, 2], points[:, 0], bins=shape, range=edges, weights=weights)[0] for weights in (None, points[:, 1]))
    nearest = ndimage.distance_transform_edt(count == 0, return_distances=False, return_indices=True)
    return (total / np.maximum(1, count))[tuple(nearest)]


def scanned_roof(school_id, root):
    from survey import Site, read_cloud, source_offset
    school, scope = (json.loads((root / "schools" / school_id / name).read_text()) for name in ("school.json", "scope.json"))
    site = Site(school, scope)
    return roof_cells(read_cloud(site, scope, root / "data/raw" / school_id / "lidar.npy", source_offset(school, "lidar")), site), (site.west, site.north)


def main(school_id):
    root = Path(__file__).resolve().parent.parent
    roof, origin = scanned_roof(school_id, root)
    buildings = json.loads((root / "public/schools" / school_id / "map.json").read_text())["buildings"]
    fits = list(fits_of(buildings, roof, origin))
    well = [fit for _, fit in fits if fit["covered"] > WORTH_REPORTING["covered"]]
    print(f"{len(fits)} buildings measured, {len(well)} lie on their roof")
    print("whole-map offset (east, south) in metres:", Counter(fit["shift"] for fit in well).most_common(5))
    for building, fit in sorted(fits, key=lambda pair: pair[1]["covered"] - pair[1]["spilled"]):
        is_moved = fit["gain"] > WORTH_REPORTING["gain"] and max(map(abs, fit["shift"])) >= WORTH_REPORTING["shift"]
        problem = "no roof" if fit["covered"] < WORTH_REPORTING["covered"] - 0.5 else "moved" if is_moved else "roof goes on" if fit["spilled"] > WORTH_REPORTING["spilled"] else "part missing" if fit["covered"] < WORTH_REPORTING["covered"] else None
        if problem and (building["isUniversity"] or "--all" in sys.argv):
            print(f"{problem:13} {building['id']} {building['name']} {building['type']}{' crafted' if building['isLandmark'] else ''}  covered {fit['covered']:.2f}  outside {fit['spilled']:.2f}  shift {fit['shift']}")


if __name__ == "__main__":
    main(sys.argv[1])
