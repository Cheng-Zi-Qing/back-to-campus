import math

import numpy as np
from ground_plan import contours, simplify
from scipy import ndimage
from shores import ROUGH, roughness

SHORELINE_BLUR = 2.2
BEHIND_WALL = 3.0
FARTHER_BEHIND = 5.0
LEVEL_BEHIND = 0.15
AT_EDGE = 1.0
SLOPE_AT_EDGE = 1.0
LOWEST_WALL = 2.0
LONGEST_GAP = 10.0
SHORTEST_WALL = 9.0
SMOOTHING = 9
CLOSE_TO_BRIDGE = 2.5
PAVED_SHARE = 0.7


def quay_lines(canvas, layers, level):
    water = layers["water"]
    if not water.any():
        return []
    scale = canvas.shape[0] // water.shape[0]
    outward = ndimage.gaussian_filter(ndimage.distance_transform_edt(water) - ndimage.distance_transform_edt(~water), SHORELINE_BLUR)
    fine = ndimage.zoom(outward, scale, order=1, grid_mode=True, mode="nearest")
    downhill, across = np.gradient(outward)
    band = (fine < 0) & (fine > -5)
    size = 4 * scale + 1
    share = ndimage.uniform_filter((band & layers["paved"]).astype("f4"), size) / np.maximum(ndimage.uniform_filter(band.astype("f4"), size), 1e-3)
    smooth = roughness(layers["colors"], scale) <= ROUGH
    hard = (share > PAVED_SHARE) & smooth & ~layers["bridges"]

    def ground_at(x, z):
        spot = [[canvas.row(z) / scale], [canvas.column(x) / scale]]
        return float(ndimage.map_coordinates(layers["ground"], spot, order=1, mode="nearest")[0])

    def wall_point(point):
        row, column = min(canvas.shape[0] - 1, canvas.row(point[1])), min(canvas.shape[1] - 1, canvas.column(point[0]))
        cell = row // scale, column // scale
        inland = -np.array([across[cell], downhill[cell]])
        inland /= np.hypot(*inland) or 1
        top, farther = (ground_at(point[0] + inland[0] * away, point[1] + inland[1] * away) for away in (BEHIND_WALL, FARTHER_BEHIND))
        edge = ground_at(point[0] + inland[0] * AT_EDGE, point[1] + inland[1] * AT_EDGE)
        is_wall = hard[row, column] and top - level > LOWEST_WALL and farther - top < LEVEL_BEHIND and top - edge < SLOPE_AT_EDGE
        return top if is_wall else None

    quays = []
    for line in contours(canvas, fine):
        tops = close_gaps(line, [wall_point(point) for point in line])
        run = []
        for point, top in [*zip(line, tops), (None, None)]:
            if top is not None:
                run.append((point, top))
                continue
            quays += finish_wall(run)
            run = []
    return quays


def close_gaps(line, tops):
    closed = list(tops)
    found = [index for index, top in enumerate(tops) if top is not None]
    for before, after in zip(found, found[1:]):
        length = sum(math.dist(a, b) for a, b in zip(line[before:after], line[before + 1:after + 1]))
        if after - before > 1 and length < LONGEST_GAP:
            closed[before + 1:after] = [(tops[before] + tops[after]) / 2] * (after - before - 1)
    return closed


def finish_wall(run):
    points = [point for point, _ in run]
    if sum(math.dist(a, b) for a, b in zip(points, points[1:])) < SHORTEST_WALL:
        return []
    tops = ndimage.uniform_filter1d(ndimage.median_filter(np.array([top for _, top in run]), SMOOTHING, mode="nearest"), SMOOTHING, mode="nearest")
    height = {tuple(point): top for point, top in zip(points, tops)}
    return [[[round(x, 2), round(float(height[x, z]), 2), round(z, 2)] for x, z in simplify(points)]]
