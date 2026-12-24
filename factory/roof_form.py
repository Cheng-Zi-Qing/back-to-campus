import math

import numpy as np

SHIFTS = np.arange(-2.0, 2.1, 1.0)
HIP_REACHES = (-1.5, 0.0, 1.5)
KEPT_SHARE = 0.75
WORST_COUNTED = 1.0
STEEPEST = 1.6
ROUNDS = 3
HIP_BETTER = 0.73
TURN_BETTER = 0.8
CLOSE_ENOUGH = 0.2
CLOSE_OVERALL = 0.1
FEWEST_SPOTS = 12


def main_direction(ring):
    edges = [(math.hypot(bx - ax, bz - az), bx - ax, bz - az) for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1])]
    length, across, down = max(edges)
    return across / length, down / length


def largest_box(filled):
    heights, best = np.zeros(filled.shape[1], int), (0, 0, 0, 0, 0)
    for row, cells in enumerate(filled):
        heights = np.where(cells, heights + 1, 0)
        for left in np.flatnonzero(heights):
            lowest = np.minimum.accumulate(heights[left:])
            areas = lowest * np.arange(1, len(lowest) + 1)
            right = int(areas.argmax())
            if areas[right] > best[0]:
                best = (int(areas[right]), int(left), row + 1 - int(lowest[right]), int(left) + right + 1, row + 1)
    return best[1:]


def main_box(ring, is_inside):
    along = main_direction(ring)
    turned = np.array([(x * along[0] + z * along[1], z * along[0] - x * along[1]) for x, z in ring])
    (west, north), (east, south) = turned.min(axis=0), turned.max(axis=0)
    us, vs = np.meshgrid(np.arange(west + 0.5, east), np.arange(north + 0.5, south))
    if us.size == 0:
        return None
    xs, zs = us * along[0] - vs * along[1], us * along[1] + vs * along[0]
    left, top, right, bottom = largest_box(is_inside(xs, zs))
    if min(right - left, bottom - top) < 3:
        return None
    window = (slice(top, bottom), slice(left, right))
    us, vs = us[window] - us[window].mean(), vs[window] - vs[window].mean()
    if right - left >= bottom - top:
        return {"direction": along, "along": us, "across": vs, "spots": (xs[window], zs[window])}
    return {"direction": (-along[1], along[0]), "along": vs, "across": us, "spots": (xs[window], zs[window])}


def misfit(distances, heights):
    kept = np.ones_like(distances, bool)
    count = math.ceil(distances.shape[1] * KEPT_SHARE)
    for _ in range(ROUNDS):
        number = kept.sum(axis=1, keepdims=True)
        middle, level = (distances * kept).sum(axis=1, keepdims=True) / number, (heights * kept).sum(axis=1, keepdims=True) / number
        spread = (((distances - middle) ** 2) * kept).sum(axis=1, keepdims=True)
        slope = np.clip(-((distances - middle) * (heights - level) * kept).sum(axis=1, keepdims=True) / np.maximum(spread, 1e-9), 0, STEEPEST)
        off = np.abs(heights - (level + slope * (middle - distances)))
        order = np.argsort(off, axis=1, kind="stable")[:, :count]
        kept = np.zeros_like(kept)
        np.put_along_axis(kept, order, True, axis=1)
    return {"mostly": float((np.where(kept, off, 0).sum(axis=1) / count).min()), "overall": float(np.minimum(off, WORST_COUNTED).mean(axis=1).min())}


def roof_form(ring, is_inside, height_at):
    box = main_box(ring, is_inside)
    if box is None:
        return None
    heights, along, across = height_at(*box["spots"]).ravel(), box["along"].ravel(), box["across"].ravel()
    if len(heights) < FEWEST_SPOTS:
        return None
    reach = along.max() - across.max()
    lengthwise = misfit(np.array([np.abs(across - shift) for shift in SHIFTS]), heights)
    crosswise = misfit(np.array([np.abs(along - shift) for shift in SHIFTS]), heights)
    hipped = misfit(np.array([np.maximum(np.abs(across - shift), np.abs(along - slide) - (reach + more))
                              for shift in SHIFTS for slide in SHIFTS for more in HIP_REACHES if reach + more >= 0]), heights)
    gabled = min(lengthwise["overall"], crosswise["overall"])
    is_hipped = gabled > CLOSE_OVERALL and hipped["overall"] < HIP_BETTER * gabled
    is_turned = not is_hipped and lengthwise["mostly"] > CLOSE_ENOUGH and crosswise["mostly"] < TURN_BETTER * lengthwise["mostly"]
    (x, z) = box["direction"]
    return {"ridge": [round(-z, 3), round(x, 3)] if is_turned else [round(x, 3), round(z, 3)], "isHipped": bool(is_hipped)}
