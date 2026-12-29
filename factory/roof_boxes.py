import math

import numpy as np
from scipy import ndimage

from rasters import fill_gaps
from ring_fit import is_within, kept_inside
from tiers import closed, outline, simplify

LEAST_RISE = 1.0
STEEP = 1.0
LEAST_AREA = 6
RECTANGLE_SHARE = 0.6
LEVEL_SPREAD = 2.0
SMALL_CLUTTER = 60
SLENDER = 1.4
CLUTTER_SHARE = 0.25
OUTLINE_TOLERANCE = 1.2
SLIVER_HALF_WIDTH = 5
PULL = 0.5
INSET = 0.05
EDGE_STEP = 0.05
SAME_LEVEL = 3.0
SHARED_EDGE = 0.25
SHRINK_STEP = 0.02
LEAST_SHARE = 0.5
LOWEST_ROOM = 2.4


def find_roof_boxes(heights, inside, base, *, direction):
    calm = np.where(inside, np.maximum(heights, base), heights)
    regions, count = ndimage.label(inside & (heights > base + LEAST_RISE))
    boxes = []
    for number in range(1, count + 1):
        region = regions == number
        solid = ndimage.binary_opening(region, structure=np.ones((2, 2), bool))
        if solid.sum() < LEAST_AREA:
            calm = np.where(region, base, calm)
            continue
        low, high = np.percentile(heights[solid], [20, 80])
        top = float(np.percentile(heights[solid], 60))
        if top - base > SLENDER * math.sqrt(solid.sum()):
            calm = np.where(region, base, calm)
        elif rim_step(heights, region, inside, base) > STEEP and high - low < LEVEL_SPREAD:
            ring = box_ring(solid, inside, direction)
            boxes += [] if ring is None else [{"ring": ring, "base": base, "top": top}]
            calm = np.where(region, base, calm)
        elif region.sum() < SMALL_CLUTTER or steep_cells(calm, region).sum() > CLUTTER_SHARE * region.sum():
            calm = np.where(region, base, calm)
    return boxes, calm


def boxes_on_tiers(heights, tiers, *, direction):
    found = []
    for tier in tiers:
        higher = [other["region"] for other in tiers if other["base"] >= tier["top"]]
        free = tier["region"] & ~ndimage.binary_dilation(np.any(higher, axis=0), iterations=2) if higher else tier["region"]
        found += find_roof_boxes(np.where(free, heights, tier["top"]), free, tier["top"], direction=direction)[0]
    return found


def without_cars(boxes, building_type):
    return [box for box in boxes if building_type != "ramp" or box["top"] - box["base"] >= LOWEST_ROOM]


def rim_step(heights, region, inside, base):
    beyond = ndimage.binary_dilation(region, iterations=2) & ~region & inside
    edge = region & (ndimage.binary_dilation(beyond) if beyond.any() else ~ndimage.binary_erosion(region))
    outer = float(np.median(heights[beyond])) if beyond.any() else base
    return float(np.median(heights[edge])) - outer


def steep_cells(heights, region):
    down, across = (np.abs(np.diff(heights, axis=axis, append=np.take(heights, [-1], axis=axis))) for axis in (0, 1))
    return region & (np.maximum(down, across) > STEEP)


def box_ring(region, inside, direction):
    rows, columns = np.nonzero(region)
    length = math.hypot(*direction)
    along = (direction[0] / length, direction[1] / length)
    corners = np.array([(column + dx, row + dz) for row, column in zip(rows, columns) for dx in (0, 1) for dz in (0, 1)], float)
    u, v = corners @ along, corners @ (-along[1], along[0])
    skew = (abs(along[0]) + abs(along[1]) - 1) / 2
    (west, east), (north, south) = ((float(axis.min()) + skew, float(axis.max()) - skew) for axis in (u, v))
    set_back = ndimage.binary_erosion(inside)
    spot = lambda a, b: (a * along[0] - b * along[1], a * along[1] + b * along[0])
    west, east, north, south = pulled_in((west, east, north, south), lambda a, b: is_on_roof(set_back, spot(a, b)))
    if (east - west) * (south - north) >= RECTANGLE_SHARE * region.sum() and region.sum() >= RECTANGLE_SHARE * (east - west) * (south - north):
        return [tuple(round(value, 2) for value in spot(a, b)) for a, b in ((west, north), (east, north), (east, south), (west, south))]
    return traced(region & set_back)


def traced(region):
    parts, count = ndimage.label(ndimage.binary_opening(region, structure=np.ones((2, 2), bool)))
    if count == 0:
        return None
    largest = parts == int(np.bincount(parts.ravel())[1:].argmax()) + 1
    ring = simplify(closed(outline(ndimage.binary_fill_holes(largest))), OUTLINE_TOLERANCE)[:-1]
    return ring if len(ring) >= 3 else None


def within_walls(ring, outer):
    middle = tuple(sum(axis) / len(ring) for axis in zip(*ring))
    for size in np.arange(1, LEAST_SHARE, -SHRINK_STEP):
        smaller = ring if size == 1 else [tuple(center + (value - center) * float(size) for value, center in zip(point, middle)) for point in ring]
        if all(is_within(point, outer) for point in points_along(smaller)):
            return smaller
    return kept_inside(ring, outer)


def points_along(ring):
    return [(ax + (bx - ax) * share, az + (bz - az) * share) for (ax, az), (bx, bz) in zip(ring, [*ring[1:], ring[0]]) for share in np.arange(0, 1, EDGE_STEP)]


def is_on_roof(inside, spot):
    column, row = math.floor(spot[0]), math.floor(spot[1])
    return 0 <= row < inside.shape[0] and 0 <= column < inside.shape[1] and bool(inside[row, column])


def pulled_in(sides, is_covered):
    west, east, north, south = sides
    while east - west > PULL and south - north > PULL:
        shares = np.arange(EDGE_STEP / 2, 1, EDGE_STEP)
        edges = {
            "west": [(west + INSET, north + (south - north) * share) for share in shares],
            "east": [(east - INSET, north + (south - north) * share) for share in shares],
            "north": [(west + (east - west) * share, north + INSET) for share in shares],
            "south": [(west + (east - west) * share, south - INSET) for share in shares],
        }
        hanging = {side: sum(not is_covered(*point) for point in points) for side, points in edges.items()}
        worst = max(hanging, key=hanging.get)
        if hanging[worst] == 0:
            break
        west, east = west + PULL * (worst == "west"), east - PULL * (worst == "east")
        north, south = north + PULL * (worst == "north"), south - PULL * (worst == "south")
    return west, east, north, south


def without_next_door(heights, inside, around, base):
    regions, count = ndimage.label(inside & (heights > base + LEAST_RISE))
    taken = np.zeros(inside.shape, bool)
    for number in range(1, count + 1):
        region = regions == number
        for part in slivers(region):
            edge = ndimage.binary_dilation(part, iterations=2) & ~inside & ~np.isnan(around)
            level = float(np.median(heights[part]))
            touching = edge & (np.abs(around - level) < SAME_LEVEL)
            if touching.sum() > SHARED_EDGE * part.sum():
                taken |= part
    if not taken.any() or not (inside & ~taken).any():
        return heights
    return np.where(inside, fill_gaps(np.where(inside & ~ndimage.binary_dilation(taken), heights, np.nan)), heights)


def slivers(region):
    deep = ndimage.binary_opening(np.pad(region, SLIVER_HALF_WIDTH), structure=np.ones((2 * SLIVER_HALF_WIDTH + 1,) * 2, bool))[SLIVER_HALF_WIDTH:-SLIVER_HALF_WIDTH, SLIVER_HALF_WIDTH:-SLIVER_HALF_WIDTH]
    parts, count = ndimage.label(region & ~deep)
    return [parts == number for number in range(1, count + 1) if (parts == number).sum() >= LEAST_AREA]
