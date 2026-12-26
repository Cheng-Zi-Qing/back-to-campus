import math
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Any

import numpy as np
from numpy.typing import NDArray
from scipy import ndimage

Field = NDArray[Any]
Line = dict[str, Any]
Points = list[list[float]]

PER_METER = 2
REACH = 4.2
STEPS_PER_METER = 32
EDGE_VALUE = 128
CORNER_RADIUS = 5.0
CORNER_REACH = 16
CORNER_TOLERANCE = 0.35
TURN_SINE = 0.42
KERB_TOLERANCE = 0.6
SHORTEST_KERB = 2.5
SMALLEST_ISLAND = 5
SMALLEST_GRASS = 8
SIMPLIFY = 0.05
RAMP_STEP = 0.25
VERGE_BLUR = 4
VISIBLE_REACH = 6
STREET_KINDS = frozenset({"primary", "secondary", "tertiary", "unclassified", "residential", "primary_link", "secondary_link", "tertiary_link"})
ROAD_KINDS = STREET_KINDS | {"service"}
WALK_KINDS = frozenset({"footway", "path", "cycleway", "pedestrian"})


@dataclass(frozen=True)
class Canvas:
    west: float
    north: float
    width: int
    depth: int

    @property
    def shape(self) -> tuple[int, int]:
        return self.depth * PER_METER, self.width * PER_METER

    def column(self, x: float) -> int:
        return math.floor((x - self.west) * PER_METER)

    def row(self, z: float) -> int:
        return math.floor((z - self.north) * PER_METER)

    def position(self, row: float, column: float) -> tuple[float, float]:
        return self.west + (column + 0.5) / PER_METER, self.north + (row + 0.5) / PER_METER

    def around(self, points: Points, margin: float) -> tuple[slice, slice]:
        xs, zs = [p[0] for p in points], [p[1] for p in points]
        rows, columns = self.shape
        top, bottom = (min(rows, max(0, self.row(z))) for z in (min(zs) - margin, max(zs) + margin + 1))
        left, right = (min(columns, max(0, self.column(x))) for x in (min(xs) - margin, max(xs) + margin + 1))
        return slice(top, bottom), slice(left, right)

    def grid(self, window: tuple[slice, slice]) -> tuple[Field, Field]:
        rows, columns = np.ogrid[window]
        return self.west + (columns + 0.5) / PER_METER, self.north + (rows + 0.5) / PER_METER


def on_the_ground(lines: list[Line]) -> list[Line]:
    return [line for line in lines if not line["bridge"] and not line["tunnel"]]


def distance_to_segment(grid: tuple[Field, Field], start: list[float], end: list[float]) -> Field:
    x, z = grid
    along_x, along_z = end[0] - start[0], end[1] - start[1]
    share = np.clip(((x - start[0]) * along_x + (z - start[1]) * along_z) / (along_x**2 + along_z**2 or 1), 0, 1)
    return np.hypot(x - start[0] - along_x * share, z - start[1] - along_z * share)


def line_field(canvas: Canvas, lines: list[Line]) -> Field:
    field = np.full(canvas.shape, -REACH, "f4")
    for line in on_the_ground(lines):
        half = line["width"] / 2
        for start, end in zip(line["points"], line["points"][1:]):
            window = canvas.around([start, end], half + REACH)
            field[window] = np.maximum(field[window], half - distance_to_segment(canvas.grid(window), start, end))
    return field


def ring_field(canvas: Canvas, rings: list[Points]) -> Field:
    field = np.full(canvas.shape, -REACH, "f4")
    for ring in rings:
        window = canvas.around(ring, REACH)
        x, z = canvas.grid(window)
        nearest, inside = np.full(field[window].shape, np.inf), np.zeros(field[window].shape, bool)
        for start, end in zip(ring, ring[1:] + ring[:1]):
            nearest = np.minimum(nearest, distance_to_segment((x, z), start, end))
            if start[1] != end[1]:
                crossing = (start[1] > z) != (end[1] > z)
                inside ^= crossing & (x < (end[0] - start[0]) * (z - start[1]) / (end[1] - start[1]) + start[0])
        field[window] = np.maximum(field[window], np.where(inside, nearest, -nearest))
    return field


def edge_distances(mask: Field) -> tuple[Field, Field]:
    with ThreadPoolExecutor(2) as pool:
        inside, outside = pool.map(lambda side: ndimage.distance_transform_edt(side).astype("f4"), (mask, ~mask))
    return inside, outside


def mask_field(mask: Field) -> Field:
    inside, outside = edge_distances(mask)
    return ndimage.gaussian_filter((inside - outside) / PER_METER, 1.2)


def even_verge(paved: Field) -> Field:
    share = ndimage.gaussian_filter((paved > 0).astype("f4"), VERGE_BLUR * PER_METER)
    return mask_field(share > 0.5)


def corners_of(lines: list[Line]) -> list[tuple[float, float]]:
    headings = defaultdict(list)
    for line in on_the_ground(lines):
        for start, end in zip(line["points"], line["points"][1:]):
            length = math.dist(start, end)
            if length > 0:
                heading = ((end[0] - start[0]) / length, (end[1] - start[1]) / length)
                headings[tuple(start)].append(heading)
                headings[tuple(end)].append(heading)
    return [spot for spot, around in headings.items()
            if len(around) > 2 and any(abs(around[0][0] * dz - around[0][1] * dx) > TURN_SINE for dx, dz in around[1:])]


def round_corners(canvas: Canvas, field: Field, lines: list[Line]) -> Field:
    rounded = field.copy()
    margin = CORNER_REACH + CORNER_RADIUS + 1
    for x, z in corners_of(lines):
        window = canvas.around([[x, z]], margin)
        near = field[window]
        if near.size == 0:
            continue
        closed = ndimage.distance_transform_edt(near > -CORNER_RADIUS * 0.8) / PER_METER - CORNER_RADIUS * 0.8
        closed = ndimage.gaussian_filter(closed, 1.0) - CORNER_TOLERANCE
        grid_x, grid_z = canvas.grid(window)
        is_near = np.hypot(grid_x - x, grid_z - z) < CORNER_REACH
        rounded[window] = np.where(is_near, np.maximum(rounded[window], closed), rounded[window])
    return rounded


def crossing_edges(field: Field) -> dict[tuple[int, int, int], tuple[float, float]]:
    crossings = {}
    inside = field > 0
    for axis, (step_row, step_column) in enumerate(((0, 1), (1, 0))):
        here, there = field[: field.shape[0] - step_row, : field.shape[1] - step_column], field[step_row:, step_column:]
        changed = inside[: field.shape[0] - step_row, : field.shape[1] - step_column] != inside[step_row:, step_column:]
        for row, column in zip(*(axis_index.tolist() for axis_index in np.nonzero(changed))):
            share = float(here[row, column] / (here[row, column] - there[row, column]))
            crossings[(row, column, axis)] = (row + share * step_row, column + share * step_column)
    return crossings


def cell_links(corners: tuple[bool, bool, bool, bool], cell: tuple[int, int]) -> list[tuple[tuple[int, int, int], tuple[int, int, int]]]:
    row, column = cell
    edges = ((row, column, 0), (row, column + 1, 1), (row + 1, column, 0), (row, column, 1))
    leaving = [edges[i] for i in range(4) if corners[i] and not corners[(i + 1) % 4]]
    entering = [edges[i] for i in range(4) if not corners[i] and corners[(i + 1) % 4]]
    if len(leaving) == 2:
        entering = entering[::-1] if edges.index(leaving[0]) + 1 != edges.index(entering[0]) else entering
    return list(zip(leaving, entering))


def contours(canvas: Canvas, field: Field) -> list[Points]:
    crossings = crossing_edges(field)
    inside = field > 0
    total = inside[:-1, :-1].astype("i1") + inside[:-1, 1:] + inside[1:, :-1] + inside[1:, 1:]
    following = {}
    for row, column in zip(*(index.tolist() for index in np.nonzero((total > 0) & (total < 4)))):
        corners = (bool(inside[row, column]), bool(inside[row, column + 1]), bool(inside[row + 1, column + 1]), bool(inside[row + 1, column]))
        following.update({start: end for start, end in cell_links(corners, (row, column))})
    starts = set(following) - set(following.values())
    lines = [walk_chain(following, start) for start in sorted(starts)]
    while following:
        lines.append(walk_chain(following, next(iter(following))))
    return [[list(canvas.position(*crossings[key])) for key in line] for line in lines]


def walk_chain(following: dict[Any, Any], start: Any) -> list[Any]:
    chain = [start]
    while chain[-1] in following:
        chain.append(following.pop(chain[-1]))
    return chain


def simplify(points: Points, tolerance: float = SIMPLIFY) -> Points:
    kept, pending = {0, len(points) - 1}, [(0, len(points) - 1)]
    spots = np.array(points)
    while pending:
        first, last = pending.pop()
        if last - first < 2:
            continue
        inner = spots[first + 1:last]
        away = distance_to_segment((inner[:, 0], inner[:, 1]), points[first], points[last])
        farthest = int(np.argmax(away))
        if away[farthest] > tolerance:
            middle = first + 1 + farthest
            kept.add(middle)
            pending += [(first, middle), (middle, last)]
    return [points[index] for index in sorted(kept)]


def kerb_lines(canvas: Canvas, roads: Field, kerbed: Field, hidden: Field | None = None) -> list[Points]:
    has_kerb = np.abs(kerbed) < KERB_TOLERANCE
    if hidden is not None:
        has_kerb &= ~hidden
    kerbs = []
    for line in contours(canvas, roads):
        run: Points = []
        for point in [*line, None]:
            if point is not None and has_kerb[canvas.row(point[1]), canvas.column(point[0])]:
                run.append(point)
                continue
            if len(run) > 1 and sum(math.dist(a, b) for a, b in zip(run, run[1:])) > SHORTEST_KERB:
                kerbs.append(simplify(run))
            run = []
    return kerbs


def without_potholes(canvas: Canvas, roads: Field, trees: list[dict[str, Any]]) -> Field:
    return without_scraps(canvas, roads, trees, soft=roads <= 0, smallest=SMALLEST_ISLAND)


def without_grass_scraps(canvas: Canvas, paved: Field, roads: Field, trees: list[dict[str, Any]]) -> Field:
    return without_scraps(canvas, paved, trees, soft=(paved <= 0) & (roads <= 0), smallest=SMALLEST_GRASS)


def without_scraps(canvas: Canvas, hard: Field, trees: list[dict[str, Any]], *, soft: Field, smallest: float) -> Field:
    scraps, _ = ndimage.label(soft)
    sizes = np.bincount(scraps.ravel())
    is_scrap = sizes < smallest * PER_METER**2
    is_scrap[0] = False
    rows, columns = hard.shape
    for tree in trees:
        row, column = canvas.row(tree["z"]), canvas.column(tree["x"])
        if 0 <= row < rows and 0 <= column < columns:
            is_scrap[scraps[row, column]] = False
    return np.where(is_scrap[scraps], KERB_TOLERANCE, hard)


def ramp_points(canvas: Canvas, roads: Field, lines: list[Line]) -> list[tuple[float, float, float]]:
    ramps = []
    rows, columns = roads.shape
    for line in on_the_ground(lines):
        was_road = None
        for start, end in zip(line["points"], line["points"][1:]):
            count = max(1, math.ceil(math.dist(start, end) / RAMP_STEP))
            for step in range(count + 1):
                x, z = (start[axis] + (end[axis] - start[axis]) * step / count for axis in (0, 1))
                row, column = canvas.row(z), canvas.column(x)
                is_road = bool(roads[row, column] > 0) if 0 <= row < rows and 0 <= column < columns else None
                if None not in (was_road, is_road) and is_road != was_road:
                    ramps.append((round(x, 2), round(z, 2), line["width"]))
                was_road = is_road
    return ramps


def see_through_canopy(planted: Field, canopy: Field) -> Field:
    if canopy.all():
        return planted
    away, nearest = ndimage.distance_transform_edt(canopy, return_indices=True)
    return np.where(away > VISIBLE_REACH * PER_METER, planted, planted[tuple(nearest)])


def encode_distance(field: Field) -> Field:
    return np.clip(np.round(EDGE_VALUE + field * STEPS_PER_METER), 0, 255).astype("u1")
