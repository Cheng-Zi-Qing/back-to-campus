import math

import numpy as np
from scipy import ndimage

VIEW_DIRECTIONS = 48


def fill_gaps(grid):
    known = ~np.isnan(grid)
    if known.all():
        return grid
    if not known.any():
        raise ValueError("a grid without any known cell cannot be filled")
    rows, columns = grid.shape
    if min(rows, columns) <= 2:
        return np.where(known, grid, np.nanmean(grid)).astype("f4")
    padded = np.pad(np.where(known, grid, 0), ((0, rows % 2), (0, columns % 2)))
    weight = np.pad(known.astype("f4"), ((0, rows % 2), (0, columns % 2)))
    blocks = (padded.shape[0] // 2, 2, padded.shape[1] // 2, 2)
    count = weight.reshape(blocks).sum(axis=(1, 3))
    with np.errstate(invalid="ignore"):
        coarse = np.where(count > 0, padded.reshape(blocks).sum(axis=(1, 3)) / count, np.nan).astype("f4")
    coarse = fill_gaps(coarse)
    row, column = np.arange(rows) / 2 - 0.25, np.arange(columns) / 2 - 0.25
    smooth = ndimage.map_coordinates(coarse, np.meshgrid(row, column, indexing="ij"), order=1, mode="nearest", output="f4")
    return np.where(known, grid, smooth).astype("f4")


def look_from(target, angle, blocked):
    column, row, half = target
    options = []
    for distance in (half * 1.5 + 22, half * 2.1 + 35, half * 1.2 + 12):
        x, z = column + math.cos(angle) * distance, row + math.sin(angle) * distance
        inside = 3 < z < blocked.shape[0] - 3 and 3 < x < blocked.shape[1] - 3
        if not inside or blocked[int(z) - 2:int(z) + 3, int(x) - 2:int(x) + 3].any():
            continue
        reach = np.linspace(half * 1.05, distance, 40)
        rows, columns = (row + math.sin(angle) * reach).astype(int), (column + math.cos(angle) * reach).astype(int)
        options.append((float(blocked[rows, columns].mean()), x, z))
    return min(options, default=None, key=lambda option: option[0])


def choose_viewpoint(target, blocked):
    angles = [2 * math.pi * index / VIEW_DIRECTIONS for index in range(VIEW_DIRECTIONS)]
    looks = [look_from(target, angle, blocked) for angle in angles]
    hidden = np.array([1.0 if look is None else look[0] for look in looks])
    crowding = ndimage.gaussian_filter1d(hidden, 3, mode="wrap") + hidden
    open_sides = [index for index, look in enumerate(looks) if look is not None]
    if not open_sides:
        return None
    index = min(open_sides, key=lambda side: crowding[side])
    _, x, z = looks[index]
    return {"x": x, "z": z, "heading": math.atan2(math.cos(angles[index]), math.sin(angles[index])), "pitch": 0.08}
