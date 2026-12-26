import math

from ring_fit import crossings, is_within, walls_of
from tiers import nearest_on

REACH = 2.0
HEAD_ON = 0.6
SAME_GATE = 5.0
WITHOUT_GATES = ("skywalk", "canopy", "shelter", "garage", "stand", "church")


def find_gates(building, lines):
    if building["type"] in WITHOUT_GATES or building["isLandmark"] or building["isOpenRoof"]:
        return []
    ring = [tuple(point) for point in building["ring"]]
    found = [gate_at(mark, ring) for mark in building.get("knownGates", [])]
    for line in lines:
        if line["kind"] != "service" or line["bridge"] or line["tunnel"] or not is_near(line["points"], ring):
            continue
        for spot in spots_on(line["points"], ring, is_ramp=building["type"] == "ramp"):
            if all(math.dist(spot, other) > SAME_GATE for other in found):
                found.append(spot)
    return [[round(x, 2), round(z, 2)] for x, z in found]


def gate_at(mark, ring):
    spot = min((nearest_on(tuple(mark), *wall) for wall in walls_of(ring)), key=lambda on_wall: math.dist(mark, on_wall))
    if math.dist(mark, spot) > REACH:
        raise ValueError(f"knownGates: {mark} is {math.dist(mark, spot):.1f} m from the nearest wall")
    return spot


def is_near(points, ring):
    return all(min(p[axis] for p in points) - REACH < max(r[axis] for r in ring) and max(p[axis] for p in points) + REACH > min(r[axis] for r in ring) for axis in (0, 1))


def spots_on(points, ring, *, is_ramp):
    points = [tuple(point) for point in points]
    ends = [spot for end, before in ((points[0], points[1]), (points[-1], points[-2])) if (spot := wall_ahead(end, before, ring)) is not None]
    return ends + ([spot for a, b in zip(points, points[1:]) for spot in crossings(a, b, ring)] if is_ramp else [])


def wall_ahead(end, before, ring):
    if is_within(before, ring, slack=0) or math.dist(end, before) == 0:
        return None
    a, b = min(walls_of(ring), key=lambda wall: math.dist(end, nearest_on(end, *wall)))
    spot = nearest_on(end, a, b)
    heading = ((end[0] - before[0]) / math.dist(end, before), (end[1] - before[1]) / math.dist(end, before))
    along = ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b))
    is_head_on = abs(heading[0] * along[1] - heading[1] * along[0]) > HEAD_ON
    return spot if is_head_on and math.dist(end, spot) < REACH else None
