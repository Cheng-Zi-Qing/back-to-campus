"""Retaining walls: where the scanned ground drops suddenly, and how to cut it straight at a wall the school file names."""
import math

import numpy as np
from scipy import ndimage

STATION_METERS = 1.0
SPREAD = 1.6
FURTHER = 1
STEEPEST_BANK = 0.7
SMOOTH_METERS = 1.5
BACK_REACH = 1.4
LEAST_SHIFT, MOST_SHIFT = 1.4, 2.8
GROUND_CELL = 2
USUAL_FILL = 2.9


def shift_behind(spread):
    return min(max(spread, LEAST_SHIFT), MOST_SHIFT) if spread > SPREAD else LEAST_SHIFT


def fill_behind(spread):
    return round(shift_behind(spread) + GROUND_CELL + 0.2, 2) if spread > SPREAD else USUAL_FILL


def stations_along(path):
    points = [np.array(path[0], float)]
    for start, end in zip(path, path[1:]):
        start, end = np.array(start, float), np.array(end, float)
        count = max(1, round(math.dist(start, end) / STATION_METERS))
        points += [start + (end - start) * index / count for index in range(1, count + 1)]
    return np.array(points)


def left_of(points):
    along = np.gradient(points, axis=0)
    along /= np.linalg.norm(along, axis=1, keepdims=True)
    return np.column_stack([along[:, 1], -along[:, 0]])


def heights_at(site, ground, points):
    columns = np.clip(points[:, 0] - site.west - 0.5, 0, ground.shape[1] - 1.001)
    rows = np.clip(points[:, 1] - site.north - 0.5, 0, ground.shape[0] - 1.001)
    column, row = columns.astype(int), rows.astype(int)
    right, down = columns - column, rows - row
    upper = ground[row, column] * (1 - right) + ground[row, column + 1] * right
    lower = ground[row + 1, column] * (1 - right) + ground[row + 1, column + 1] * right
    return upper * (1 - down) + lower * down


def measured_wall(site, ground, wall):
    points = stations_along(wall["path"])
    (top, bank), (foot, apron) = (bank_beside(site, ground, wall, points, left_of(points) * side) for side in (1, -1))
    if top.mean() < foot.mean():
        return measured_wall(site, ground, {**wall, "path": wall["path"][::-1]})
    rows = np.column_stack([points[:, 0], np.minimum(foot, top), top, points[:, 1], bank, apron])
    return {"look": wall["look"], "hasRailing": wall.get("hasRailing", False), "railing": wall.get("railing", "galvanized"), "fill": fill_behind(wall.get("spread", SPREAD)), "stations": [[round(float(value), 2) for value in row] for row in rows]}


def bank_beside(site, ground, wall, points, outward):
    beside, smooth = wall.get("spread", SPREAD), wall.get("smooth", SMOOTH_METERS) / STATION_METERS
    near, far = (heights_at(site, ground, points + outward * distance) for distance in (beside, beside + FURTHER))
    slope = ndimage.gaussian_filter1d(((far - near) / FURTHER).clip(-STEEPEST_BANK, STEEPEST_BANK), smooth, mode="nearest")
    return ndimage.gaussian_filter1d(near, smooth, mode="nearest") - slope * beside, slope


def cut_at_wall(site, ground, stations, spread):
    reach, shift = spread + BACK_REACH, shift_behind(spread)
    cut = ground.copy()
    x, foot, top, z, bank, apron = np.array(stations).T
    points = np.column_stack([x, z])
    columns, rows = (slice(max(0, int(values.min() - edge - reach) - 1), int(values.max() - edge + reach) + 2) for values, edge in ((x, site.west), (z, site.north)))
    window = cut[rows, columns]
    cell_z, cell_x = np.mgrid[rows.start:rows.start + window.shape[0], columns.start:columns.start + window.shape[1]]
    cells = np.stack([cell_x + site.west + 0.5, cell_z + site.north + 0.5], axis=-1)
    nearest, side, low, high = np.full(window.shape, np.inf), *np.zeros((3, *window.shape))
    for index, (start, end) in enumerate(zip(points, points[1:])):
        along = end - start
        length = math.hypot(*along)
        share = ((cells - start) @ along) / length ** 2
        inside = (share >= (0 if index == 0 else -1)) & (share <= (1 if index == len(points) - 2 else 2))
        share = share.clip(0, 1)
        away = cells - (start + share[..., None] * along)
        distance = np.hypot(away[..., 0], away[..., 1])
        closer = inside & (distance < nearest)
        nearest = np.where(closer, distance, nearest)
        between = lambda values: values[index] + (values[index + 1] - values[index]) * share
        out = np.where(away @ np.array([along[1], -along[0]]) >= 0, distance, -distance)
        side = np.where(closer, out, side)
        low = np.where(closer, between(foot) + between(apron) * np.maximum(-out, 0), low)
        high = np.where(closer, between(top) + between(bank) * np.maximum(out, 0), high)
    known = np.isfinite(nearest)
    front = known & (side >= -spread) & (side < shift)
    back = known & (side >= shift) & (side <= reach)
    cut[rows, columns] = np.where(front, low, np.where(back, high, window))
    return cut


def with_retaining_walls(site, ground, walls):
    measured = [measured_wall(site, ground, wall) for wall in walls]
    for wall, named in zip(measured, walls):
        ground = cut_at_wall(site, ground, wall["stations"], named.get("spread", SPREAD))
    return ground, measured
