import math

import numpy as np
from scipy import ndimage

from tiers import closed, length_of, outline

CELL = 0.5
GAP_TO_MAPPED = 1.5
SMALLEST = 22
SMALLEST_BESIDE_MAPPED = 120
BESIDE = 4
SMOOTHING = np.ones((5, 5), bool)
SAME_LINES = (1.2, 2.2, 3.2)
NARROW_NECK = 4
SMALLEST_HOUSE = 30
MOST_CORNERS = 14
MOST_CORNERS_PER_LENGTH = 0.18
TURN_STEP = 3
FULL_BOX = 0.78
AREA_KEPT = (0.8, 1.25)
FIRST_ID = 9_000_000_000_000


def turned(spots, angle):
    across, down = math.cos(angle), math.sin(angle)
    return np.c_[spots[:, 0] * across + spots[:, 1] * down, -spots[:, 0] * down + spots[:, 1] * across]


def best_turn(spots):
    def box(angle):
        spread = np.percentile(turned(spots, angle), 99, axis=0) - np.percentile(turned(spots, angle), 1, axis=0)
        return spread[0] * spread[1]
    return min((math.radians(degrees) for degrees in range(-45, 45, TURN_STEP)), key=box)


def same_lines(values, reach):
    groups = []
    for value in sorted(set(values)):
        if groups and value - groups[-1][0] < reach:
            groups[-1].append(value)
        else:
            groups.append([value])
    return {value: sum(group) / len(group) for group in groups for value in group}


def without_straight_points(ring):
    while True:
        kept = [point for index, point in enumerate(ring) if point != ring[index - 1]]
        corners = [here for before, here, after in zip(kept[-1:] + kept[:-1], kept, kept[1:] + kept[:1])
                   if not (before[0] == here[0] == after[0] or before[1] == here[1] == after[1])]
        if len(corners) == len(ring):
            return corners
        ring = corners


def area_of(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def squared_ring(spots):
    low = spots.min(axis=0) - 3 * CELL
    cells = np.floor((spots - low) / CELL).astype(int)
    seen = np.zeros(cells.max(axis=0)[::-1] + 7, bool)
    seen[cells[:, 1], cells[:, 0]] = True
    solid = ndimage.binary_opening(ndimage.binary_closing(seen, SMOOTHING), SMOOTHING)
    pieces, count = ndimage.label(solid)
    if count == 0:
        return None
    solid = ndimage.binary_fill_holes(pieces == 1 + int(np.argmax(np.bincount(pieces.ravel())[1:])))
    rows, columns = np.nonzero(solid)
    left, right, top, bottom = columns.min(), columns.max() + 1, rows.min(), rows.max() + 1
    box = [(left, top), (right, top), (right, bottom), (left, bottom)]
    traced = without_straight_points([(low[0] + column * CELL, low[1] + row * CELL) for column, row in outline(solid)])
    boxed = [(low[0] + column * CELL, low[1] + row * CELL) for column, row in box]
    if solid.sum() * CELL**2 > FULL_BOX * area_of(boxed):
        return boxed
    corners_allowed = max(MOST_CORNERS, MOST_CORNERS_PER_LENGTH * length_of(closed(traced)))
    for reach in SAME_LINES:
        across, down = same_lines([x for x, _ in traced], reach), same_lines([z for _, z in traced], reach)
        ring = without_straight_points([(across[x], down[z]) for x, z in traced])
        share = area_of(ring) / (solid.sum() * CELL**2) if len(ring) > 3 else 0
        if len(ring) <= corners_allowed and AREA_KEPT[0] < share < AREA_KEPT[1]:
            return ring
    return None


def neighbours_parted(free):
    cores, count = ndimage.label(ndimage.binary_erosion(free, iterations=NARROW_NECK))
    sizes = np.bincount(cores.ravel(), minlength=count + 1) * CELL**2
    whole, _ = ndimage.label(free)
    is_house = sizes >= SMALLEST_HOUSE
    is_house[0] = False
    houses = np.where(is_house[cores], cores, 0)
    crowded = np.zeros(whole.max() + 1, int)
    for number in np.flatnonzero(is_house):
        crowded[whole[cores == number][0]] += 1
    has_several = (crowded > 1)[whole]
    if not has_several.any():
        return whole
    nearest = ndimage.distance_transform_edt(houses == 0, return_distances=False, return_indices=True)
    return np.where(has_several, houses[tuple(nearest)] + whole.max(), whole)


def missing_buildings(site, spots, mapped):
    size = 1 / CELL
    row, column = np.floor((spots[:, 1] - site.north) * size).astype(int), np.floor((spots[:, 0] - site.west) * size).astype(int)
    roofs = np.zeros((round(site.depth * size), round(site.width * size)), bool)
    roofs[row, column] = True
    distance = ndimage.distance_transform_edt(~mapped) * CELL if mapped.any() else np.full(roofs.shape, np.inf)
    free = ndimage.binary_opening(ndimage.binary_closing(roofs) & (distance > GAP_TO_MAPPED), SMOOTHING)
    pieces = neighbours_parted(free)
    count = int(pieces.max())
    areas = np.bincount(pieces.ravel(), minlength=count + 1) * CELL**2
    nearest = ndimage.minimum(distance, pieces, np.arange(count + 1))
    owner = pieces[row, column]
    order = np.argsort(owner, kind="stable")
    starts = np.searchsorted(owner[order], np.arange(count + 2))
    found = []
    for number in range(1, count + 1):
        if areas[number] < (SMALLEST_BESIDE_MAPPED if nearest[number] < BESIDE else SMALLEST):
            continue
        own = spots[order[starts[number]:starts[number + 1]]]
        turn = best_turn(own)
        ring = squared_ring(turned(own, turn))
        is_ragged = ring is not None and len(ring) > 4 and nearest[number] < BESIDE
        if ring is None or is_ragged:
            continue
        placed = [tuple(float(value) for value in point) for point in turned(np.array(ring), -turn)]
        middle = own.mean(axis=0)
        identity = FIRST_ID + int(middle[0] - site.west) * 100_000 + int(middle[1] - site.north)
        found.append((identity, {"building": "yes"}, [*placed, placed[0]]))
    return found
