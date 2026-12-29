import math

import numpy as np

from ground_plan import PER_METER, ROAD_KINDS, Canvas, Field, line_field

ROOM_BESIDE_ROAD, ROOM_BESIDE_PATH = 0.6, 0.3
BEYOND_CROWN = 1.0
SAME_SPOT = 0.2
PLANTED_STREETS = ("pedestrian",)


def planting_field(canvas: Canvas, streets: Field, lines: list[dict]) -> Field:
    drives = line_field(canvas, [line for line in lines if line["kind"] == "service"])
    paths = line_field(canvas, [line for line in lines if line["kind"] not in ROAD_KINDS and line["kind"] not in PLANTED_STREETS])
    return np.maximum(np.maximum(streets, drives) + ROOM_BESIDE_ROAD, paths + ROOM_BESIDE_PATH)


def off_the_road(canvas: Canvas, trees: list[dict], taken: Field) -> list[dict]:
    return [placed for tree in trees if (placed := beside(canvas, tree, taken)) is not None]


def beside(canvas: Canvas, tree: dict, taken: Field) -> dict | None:
    row, column = canvas.row(tree["z"]), canvas.column(tree["x"])
    if taken[row, column] <= 0:
        return tree
    reach = tree["crownRadius"] + BEYOND_CROWN
    cells = math.ceil(reach * PER_METER)
    top, left = max(0, row - cells), max(0, column - cells)
    rows, columns = np.nonzero(taken[top:row + cells + 1, left:column + cells + 1] <= 0)
    if len(rows) == 0:
        return None
    away = np.hypot(rows + top - row, columns + left - column)
    nearest = int(np.argmin(away))
    if away[nearest] > reach * PER_METER:
        return None
    x, z = canvas.position(int(rows[nearest]) + top, int(columns[nearest]) + left)
    return {**tree, "x": round(x, 1), "z": round(z, 1)}


def fates_of_added(canvas: Canvas, added: list[dict], seen: dict) -> list[str]:
    return [fate for entry in added if (fate := fate_of(canvas, entry, seen)) is not None]


def fate_of(canvas: Canvas, entry: dict, seen: dict) -> str | None:
    spot = f"{entry['x']},{entry['z']}"
    tree = next((tree for tree in seen["standing"] if distance(tree, entry) < SAME_SPOT), None)
    if tree is None:
        return f"dropped: {spot}, not among the standing trees: outside the map or felled"
    placed = beside(canvas, tree, seen["taken"])
    if placed is None:
        return f"dropped: {spot}, a street or path is there and no free ground within {tree['crownRadius'] + BEYOND_CROWN:.1f} m"
    away = distance(placed, entry)
    return None if away < SAME_SPOT else f"moved {away:.1f} m: {spot} now stands at {placed['x']},{placed['z']}, a street or path is there"


def distance(one: dict, other: dict) -> float:
    return math.hypot(one["x"] - other["x"], one["z"] - other["z"])
