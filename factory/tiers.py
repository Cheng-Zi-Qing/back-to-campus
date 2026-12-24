import math

import numpy as np
from scipy import ndimage

MIN_STEP_METERS = 2.8
MIN_TIER_AREA = 45
OUTLINE_TOLERANCE = 1.2
STEP_SHARE = 0.6
LEAST_WING_SHARE = 0.05
LEVEL_STEP = 0.5
LEVEL_BAND = 1.5
CORNER_REACH = 2.4
WALL_REACH = 2.0
SAME_POINT = 0.05
TURNS = {(0, 1): ((1, 0), (0, 1), (-1, 0)), (1, 0): ((0, -1), (1, 0), (0, 1)), (0, -1): ((-1, 0), (0, -1), (1, 0)), (-1, 0): ((0, 1), (-1, 0), (0, -1))}


def outline(mask):
    padded = np.pad(mask, 1)
    filled = lambda row, column: bool(padded[row, column])
    edges = {}
    for row, column in np.argwhere(padded):
        if not filled(row - 1, column):
            edges.setdefault((row, column), []).append((row, column + 1))
        if not filled(row, column + 1):
            edges.setdefault((row, column + 1), []).append((row + 1, column + 1))
        if not filled(row + 1, column):
            edges.setdefault((row + 1, column + 1), []).append((row + 1, column))
        if not filled(row, column - 1):
            edges.setdefault((row + 1, column), []).append((row, column))
    start = min(edges)
    ring, here, heading = [start], edges[start].pop(), (0, 1)
    while here != start:
        ring.append(here)
        options = edges[here]
        turn = next(t for t in TURNS[heading] if (here[0] + t[0], here[1] + t[1]) in options)
        following = (here[0] + turn[0], here[1] + turn[1])
        options.remove(following)
        here, heading = following, turn
    return [(int(column) - 1, int(row) - 1) for row, column in ring]


def simplify(points, tolerance):
    if len(points) < 3:
        return points
    (x0, y0), (x1, y1) = points[0], points[-1]
    length = math.hypot(x1 - x0, y1 - y0)
    offsets = [math.hypot(x - x0, y - y0) if length == 0 else abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / length for x, y in points]
    index = int(np.argmax(offsets))
    if offsets[index] <= tolerance:
        return [points[0], points[-1]]
    return simplify(points[:index + 1], tolerance)[:-1] + simplify(points[index:], tolerance)


def closed(ring):
    return [*ring, ring[0]]


def lowest_level(heights, region, usual):
    least = max(MIN_TIER_AREA, LEAST_WING_SHARE * region.sum())
    smooth = ndimage.median_filter(np.where(region, heights, usual), size=3)
    for level in np.arange(np.floor(float(smooth[region].min())), usual - MIN_STEP_METERS, LEVEL_STEP):
        wings, count = ndimage.label(ndimage.binary_opening(region & (smooth < level + LEVEL_BAND)))
        sizes = np.bincount(wings.ravel())[1:]
        if count and sizes.max() >= least:
            found = float(np.percentile(heights[wings == int(sizes.argmax()) + 1], 60))
            return found if found < usual - MIN_STEP_METERS else usual
    return usual


def snap_to_ring(points, ring):
    return [snapped(point, ring) for point in points]


def follow_ring(points, ring):
    """Where a part runs beside the outer wall, take over the corners of that wall."""
    followed = []
    for here, there in zip(points, [*points[1:], points[0]]):
        followed.append(here)
        followed += corners_between(here, there, ring)
    return followed


def corners_between(here, there, ring):
    start, end = place_on(here, ring), place_on(there, ring)
    if start is None or end is None:
        return []
    count = len(ring)
    ahead = [ring[(start + 1 + step) % count] for step in range((end - start) % count)]
    behind = [ring[(start - step) % count] for step in range((start - end) % count)]
    fitting = [path for path in (ahead, behind) if path and all(math.dist(nearest_on(corner, here, there), corner) < CORNER_REACH for corner in path) and length_of([here, *path, there]) < math.dist(here, there) + 2 * CORNER_REACH]
    chosen = min(fitting, key=lambda path: length_of([here, *path, there]), default=[])
    return [tuple(corner) for corner in chosen if math.dist(corner, here) > SAME_POINT and math.dist(corner, there) > SAME_POINT]


def place_on(point, ring):
    offsets = [math.dist(nearest_on(point, a, b), point) for a, b in zip(ring, [*ring[1:], ring[0]])]
    index = int(np.argmin(offsets))
    return index if offsets[index] < SAME_POINT else None


def length_of(path):
    return sum(math.dist(a, b) for a, b in zip(path, path[1:]))


def without_spikes(points):
    for index, point in enumerate(points):
        before, after = points[index - 1], points[(index + 1) % len(points)]
        turn = (point[0] - before[0]) * (after[1] - point[1]) - (point[1] - before[1]) * (after[0] - point[0])
        ahead = (point[0] - before[0]) * (after[0] - point[0]) + (point[1] - before[1]) * (after[1] - point[1])
        if math.dist(point, before) < SAME_POINT or (abs(turn) < SAME_POINT and ahead < 0):
            return without_spikes([*points[:index], *points[index + 1:]])
    return points


def snapped(point, ring):
    corner = min(ring, key=lambda other: math.dist(point, other))
    if math.dist(point, corner) < CORNER_REACH:
        return tuple(corner)
    onto = min((nearest_on(point, a, b) for a, b in zip(ring, [*ring[1:], ring[0]])), key=lambda other: math.dist(point, other))
    return onto if math.dist(point, onto) < WALL_REACH else tuple(point)


def nearest_on(point, a, b):
    along = (b[0] - a[0], b[1] - a[1])
    share = ((point[0] - a[0]) * along[0] + (point[1] - a[1]) * along[1]) / ((along[0] ** 2 + along[1] ** 2) or 1)
    share = min(1, max(0, share))
    return (a[0] + along[0] * share, a[1] + along[1] * share)


def ring_around(region):
    return simplify(closed(outline(ndimage.binary_fill_holes(region))), OUTLINE_TOLERANCE)[:-1]


def find_tiers(heights, inside, base):
    raised = ndimage.binary_opening(inside & (heights > base + MIN_STEP_METERS), iterations=1)
    regions, count = ndimage.label(raised)
    tiers = []
    for number in range(1, count + 1):
        region = regions == number
        if region.sum() < MIN_TIER_AREA:
            continue
        top = lowest_level(heights, region, float(np.percentile(heights[region], 40)))
        core = ndimage.binary_erosion(region, iterations=2)
        beyond = ndimage.binary_dilation(region, iterations=2) & ~ndimage.binary_dilation(region) & inside
        edge = region & ~core
        step = float(np.median(heights[edge])) - (float(np.median(heights[beyond])) if beyond.any() else base)
        if step < STEP_SHARE * (top - base):
            continue
        ring = ring_around(region)
        if len(ring) < 3:
            continue
        tiers.append({"ring": ring, "base": base, "top": top, "region": region})
        tiers += find_tiers(heights, region, top)
    return tiers
