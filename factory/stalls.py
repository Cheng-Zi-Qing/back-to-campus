import heapq
import math
from dataclasses import dataclass

import numpy as np
from scipy import ndimage

from ground_plan import PER_METER, Canvas, Field, Points

STALL_WIDTH, STALL_DEPTH, AISLE = 2.7, 5.2, 5.0
FEWEST_STALLS = 3
ANGLE_STEP = 3
DIRECTIONS = 5
UNLIKE_PAVEMENT, ROUGH = 60, 11
ROUGH_REACH = 5
NEIGHBOURS = 13
LEAST_FILLED, LEAST_CONTRAST = 0.34, 0.2
SMALLEST_LOT = 150
PAVED_SHARE = 0.92
OPEN_AISLE = 0.7
FREE, ROW, LANE = 0, 1, 2


@dataclass(frozen=True)
class Turned:
    corner: tuple[float, float]
    along: tuple[float, float]
    rows: Field
    columns: Field

    def position(self, u: float, v: float) -> tuple[float, float]:
        (x, z), (ux, uz) = self.corner, self.along
        return x + ux * u - uz * v, z + uz * u + ux * v


def looks_parked(colors: Field, paved: Field) -> Field:
    bright = colors.mean(axis=2)
    usual = np.median(colors[paved], axis=0)
    mean = ndimage.uniform_filter(bright, ROUGH_REACH)
    rough = np.sqrt(np.maximum(0, ndimage.uniform_filter(bright**2, ROUGH_REACH) - mean**2))
    return paved & (rough > ROUGH) & (np.abs(colors - usual).sum(axis=2) > UNLIKE_PAVEMENT)


def directions(ring: Points) -> list[float]:
    found: dict[int, list[float]] = {}
    for (x0, z0), (x1, z1) in zip(ring, ring[1:] + ring[:1]):
        angle = math.atan2(z1 - z0, x1 - x0) % (math.pi / 2)
        entry = found.setdefault(round(math.degrees(angle) / ANGLE_STEP) % round(90 / ANGLE_STEP), [0.0, angle])
        entry[0] += math.dist((x0, z0), (x1, z1))
    longest = sorted(found.values(), reverse=True)[:DIRECTIONS]
    return [angle + quarter for _, angle in longest for quarter in (0, math.pi / 2)]


def turned_grid(ring: Points, angle: float, canvas: Canvas) -> Turned:
    ux, uz = math.cos(angle), math.sin(angle)
    points = np.array(ring)
    u, v = points @ [ux, uz], points @ [-uz, ux]
    along, across = (np.arange(0, np.ptp(side), 1 / PER_METER) + 0.5 / PER_METER for side in (u, v))
    corner = (ux * u.min() - uz * v.min(), uz * u.min() + ux * v.min())
    x = corner[0] + ux * along[None] - uz * across[:, None]
    z = corner[1] + uz * along[None] + ux * across[:, None]
    columns, rows = (np.floor((side - start) * PER_METER).astype(int) for side, start in ((x, canvas.west), (z, canvas.north)))
    return Turned(corner, (ux, uz), np.clip(rows, 0, canvas.shape[0] - 1), np.clip(columns, 0, canvas.shape[1] - 1))


def band_mean(field: Field, deep: int) -> Field:
    total = np.vstack([np.zeros((1, field.shape[1])), np.cumsum(field, axis=0)])
    return (total[deep:] - total[:-deep]) / deep


def runs(mask: Field) -> list[tuple[int, int]]:
    edges = np.flatnonzero(np.diff(np.r_[0, mask.astype("i1"), 0]))
    return [(int(start), int(end)) for start, end in zip(edges[::2], edges[1::2])]


def candidates(parked: Field, paved: Field, open_ground: Field):
    deep, lane = round(STALL_DEPTH * PER_METER), round(AISLE * PER_METER)
    if parked.shape[0] < deep + lane:
        return
    share = [band_mean(ndimage.uniform_filter1d(parked.astype("f4"), NEIGHBOURS, axis=1), size) for size in (deep, lane)]
    solid, clear = band_mean(paved, deep) >= PAVED_SHARE, band_mean(open_ground, lane) >= OPEN_AISLE
    for first in range(parked.shape[0] - deep - lane + 1):
        for row, aisle in ((first, first + deep), (first + lane, first)):
            contrast = share[0][row] - share[1][aisle]
            good = solid[row] & clear[aisle] & (share[0][row] > LEAST_FILLED) & (contrast > LEAST_CONTRAST)
            for start, end in runs(good):
                yield row, aisle, start, end, contrast


def find_rows(canvas: Canvas, ring: Points, colors: Field, grounds: dict[str, Field]) -> list[dict]:
    window = canvas.around(ring, 0)
    paved = grounds["lots"][window]
    if paved.sum() < SMALLEST_LOT * PER_METER**2:
        return []
    parked = np.zeros(canvas.shape, bool)
    parked[window] = looks_parked(colors[window].astype("f4"), paved)
    least = round(FEWEST_STALLS * STALL_WIDTH * PER_METER)
    grids, heap = [turned_grid(ring, angle, canvas) for angle in directions(ring)], []
    for index, grid in enumerate(grids):
        at = (grid.rows, grid.columns)
        for row, aisle, start, end, contrast in candidates(parked[at], grounds["lots"][at], grounds["open"][at]):
            if end - start >= least:
                heapq.heappush(heap, (-float(contrast[start:end].sum()), index, row, aisle, start, end))
    return settle(heap, grids, np.zeros(canvas.shape, "u1"), least)


def settle(heap: list, grids: list[Turned], taken: Field, least: int) -> list[dict]:
    deep, lane = round(STALL_DEPTH * PER_METER), round(AISLE * PER_METER)
    found = []
    while heap:
        value, index, row, aisle, start, end = heapq.heappop(heap)
        grid = grids[index]
        rows, lanes = ((grid.rows[top:top + size, start:end], grid.columns[top:top + size, start:end]) for top, size in ((row, deep), (aisle, lane)))
        free = ((taken[rows] != FREE).mean(axis=0) < 0.12) & ((taken[lanes] == ROW).mean(axis=0) < 0.12)
        if not free.all():
            for left, right in runs(free):
                if right - left >= least:
                    heapq.heappush(heap, (value * (right - left) / (end - start), index, row, aisle, start + left, start + right))
            continue
        taken[lanes], taken[rows] = LANE, ROW
        stalls = int((end - start) / PER_METER / STALL_WIDTH + 0.25)
        slack = ((end - start) / PER_METER - stalls * STALL_WIDTH) / 2
        x, z = grid.position(start / PER_METER + slack, (row if aisle > row else row + deep) / PER_METER)
        ux, uz = grid.along
        side = 1 if aisle > row else -1
        found.append({"start": [round(x, 2), round(z, 2)], "step": [round(ux * STALL_WIDTH, 4), round(uz * STALL_WIDTH, 4)],
                      "depth": [round(-uz * STALL_DEPTH * side, 3), round(ux * STALL_DEPTH * side, 3)], "stalls": stalls})
    return found
