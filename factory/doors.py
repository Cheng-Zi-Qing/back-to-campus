import math

from gates import is_near, wall_ahead
from ring_fit import nearest_on, walls_of

WALKS = ("footway", "path", "steps", "pedestrian")
DOORS_BY_WALKS = ("campus", "block")
DOORS_BY_MARKS = (*DOORS_BY_WALKS, "ramp", "shop")
ON_WALL = 1.5
SAME_DOOR = 8.0
MOST_DOORS = 8
KNOWN_RANK = -1
KIND_RANK = {"main": 0, "yes": 1}
WALK_RANK = 2
NOT_FOR_VISITORS = ("staircase", "emergency", "exit", "garage", "service", "no")


def entrances_in(elements, local):
    nodes = [(element, element.get("tags", {}).get("entrance")) for element in elements if element["type"] == "node"]
    return [{"x": round(x, 2), "z": round(z, 2), "kind": "main" if kind == "main" else "yes"}
            for element, kind in nodes if kind is not None and kind not in NOT_FOR_VISITORS for x, z in [local(element["lon"], element["lat"])]]


def find_doors(building, lines, entrances, street=None):
    if building["type"] not in DOORS_BY_MARKS or building["isLandmark"]:
        return []
    ring = [tuple(point) for point in building["ring"]]
    known = [(KNOWN_RANK, spot) for mark in building.get("knownDoors", []) if (spot := on_wall(mark, ring)) is not None]
    seen = [(KIND_RANK[mark["kind"]], spot) for mark in entrances if (spot := on_wall((mark["x"], mark["z"]), ring)) is not None]
    walked = [(WALK_RANK, spot) for line in lines if building["type"] in DOORS_BY_WALKS and is_walk(line) and is_near(line["points"], ring) for spot in ends_at(line["points"], ring)]
    away = (lambda spot: math.dist(spot, street)) if street else (lambda _: 0)
    kept = []
    for _, spot in known + sorted(seen + walked, key=lambda door: (door[0], away(door[1]))):
        if all(math.dist(spot, other) > SAME_DOOR for other in kept):
            kept.append(spot)
    return [[round(x, 2), round(z, 2)] for x, z in kept[:MOST_DOORS]]


def is_walk(line):
    return line["kind"] in WALKS and not line["bridge"] and not line["tunnel"] and len(line["points"]) > 1


def on_wall(point, ring):
    spot = min((nearest_on(point, a, b) for a, b in walls_of(ring)), key=lambda near: math.dist(near, point))
    return spot if math.dist(spot, point) < ON_WALL else None


def ends_at(points, ring):
    points = [tuple(point) for point in points]
    return [spot for end, before in ((points[0], points[1]), (points[-1], points[-2])) if (spot := wall_ahead(end, before, ring)) is not None]
