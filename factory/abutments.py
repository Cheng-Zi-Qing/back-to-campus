"""The bank that carries a bridge is as wide as the bridge: the laser grid rounds a narrow dam off, so its shoulders are filled up again."""
import math

import numpy as np

LONGEST = 12
SPARE, SLOPE = 0.7, 2.5
MOST_FILL = 3.0


def outward(points):
    (x, z), (inner_x, inner_z) = points[-1], points[-2]
    length = math.hypot(x - inner_x, z - inner_z) or 1
    return x, z, (x - inner_x) / length, (z - inner_z) / length


def window_of(shape, end, reach, corner):
    row, column = int(end[1] - corner[1]), int(end[0] - corner[0])
    return tuple(slice(min(max(0, at - reach), size), max(0, at + reach + 1)) for at, size in zip((row, column), shape))


def cell_at(ground, x, z, corner):
    rows, columns = np.clip((z - corner[1]).astype(int), 0, ground.shape[0] - 1), np.clip((x - corner[0]).astype(int), 0, ground.shape[1] - 1)
    return ground[rows, columns]


def filled(ground, end, half, corner):
    x, z, out_x, out_z = end
    width = half + SPARE + SLOPE
    window = window_of(ground.shape, end, math.ceil(LONGEST + width), corner)
    rows, columns = np.mgrid[window]
    from_x, from_z = columns + 0.5 + corner[0] - x, rows + 0.5 + corner[1] - z
    along, aside = from_x * out_x + from_z * out_z, np.abs(from_z * out_x - from_x * out_z)
    middle = cell_at(ground, x + along * out_x, z + along * out_z, corner)
    share = np.where((along >= 0) & (along <= LONGEST), np.clip((width - aside) / SLOPE, 0, 1), 0)
    raised = ground.copy()
    raised[window] += np.clip(middle - ground[window], 0, MOST_FILL) * share
    return raised


def level_approaches(ground, lines, corner):
    for line in lines:
        if line["bridge"] and len(line["points"]) > 1:
            for points in (line["points"], line["points"][::-1]):
                ground = filled(ground, outward(points), line["width"] / 2, corner)
    return ground
