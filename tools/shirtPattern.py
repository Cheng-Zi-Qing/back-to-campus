import math

from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt, intersect_point_line

FLAT = {
    "half_chest": 0.28, "long": 0.685, "half_neck": 0.084, "neck_front": 0.08, "neck_back": 0.01, "shoulder_falls": 0.066,
    "armhole": 0.25, "sleeve": 0.23, "sleeve_falls": math.radians(25), "cuff": 0.18, "rib": 0.017,
}
STRIPES = ((0.045, 0.031, "stripe"), (0.031, 0.022, "sock"), (0.022, 0.009, "stripe"))
WOVEN = 0.0125
KEEPS_OFF = 0.62
TURNED_UP = 0.022
DOUBLED = 0.4
SAME = 1e-7


def points_of():
    half, falls = FLAT["half_chest"], FLAT["sleeve_falls"]
    shoulder = Vector((half, -FLAT["shoulder_falls"]))
    along = Vector((math.cos(falls), -math.sin(falls)))
    cuff_top = shoulder + along * FLAT["sleeve"]
    cuff_low = cuff_top + Vector((-math.sin(falls), -math.cos(falls))) * FLAT["cuff"]
    armpit = shoulder - Vector((0, FLAT["armhole"]))
    return {"neck": Vector((FLAT["half_neck"], 0)), "shoulder": shoulder, "cuff_top": cuff_top, "cuff_low": cuff_low, "armpit": armpit, "hem": Vector((half, -FLAT["long"])), "along": along}


def underarm_long():
    points = points_of()
    return (points["cuff_low"] - points["armpit"]).length


def walked(corners):
    way = [corners[0]]
    for start, end in zip(corners, corners[1:]):
        steps = max(1, round((end - start).length / WOVEN))
        way += [start.lerp(end, step / steps) for step in range(1, steps + 1)]
    return way


def neckline(drop, smaller=0.0):
    wide, deep = FLAT["half_neck"] + smaller, drop + smaller
    count = max(8, round((wide + deep) * 1.6 / WOVEN))
    return [Vector((wide * math.cos(turn), -deep * math.sin(turn))) for turn in (math.pi / 2 * step / count for step in range(count + 1))]


def on_shoulder_line(place):
    points = points_of()
    way = (points["shoulder"] - points["neck"]).normalized()
    return points["neck"] + way * max(0.0, (place - points["neck"]).dot(way))


def right_half(drop):
    points = points_of()
    under = (points["cuff_low"] - points["armpit"]).normalized()
    offsets = [STRIPES[0][0]] + [low for _, low, _ in STRIPES]
    tops = [points["cuff_top"] - points["along"] * off for off in offsets]
    lows = [points["cuff_low"] - under * (off / under.dot(points["along"])) for off in offsets]
    rib = neckline(drop, FLAT["rib"])
    rib = [on_shoulder_line(rib[0]), *(place for place in rib[1:] if on_shoulder_line(place).y - place.y > WOVEN / 3)]
    top_seam = walked([points["neck"], rib[0], points["shoulder"], *tops, points["cuff_top"]])
    low_seam = walked([points["cuff_low"], *reversed(lows), points["armpit"], points["hem"]])
    lines = {
        "top": top_seam, "low": low_seam, "neck": neckline(drop), "cuff": walked([points["cuff_top"], points["cuff_low"]]),
        "hem": walked([points["hem"], Vector((0, -FLAT["long"]))]), "rib": rib, "armhole": walked([points["shoulder"], points["armpit"]]),
    }
    return {**lines, **{f"stripe{index}": walked([top, low]) for index, (top, low) in enumerate(zip(tops, lows))}}


def dye_at(place, drop):
    points = points_of()
    place = Vector((abs(place.x), place.y))
    from_cuff = (points["cuff_top"] - place).dot(points["along"])
    if place.x > FLAT["half_chest"]:
        return next((dye for high, low, dye in STRIPES if low < from_cuff < high), "own")
    wide, deep = FLAT["half_neck"] + FLAT["rib"], drop + FLAT["rib"]
    return "rib" if (place.x / wide) ** 2 + (min(0, place.y) / deep) ** 2 < 1 else "own"


def is_inside(place, outline):
    inside = False
    for (ax, ay), (bx, by) in zip(outline, outline[1:] + outline[:1]):
        if (ay > place.y) != (by > place.y) and place.x < (bx - ax) * (place.y - ay) / (by - ay) + ax:
            inside = not inside
    return inside


def panel(drop):
    half = right_half(drop)
    mirrored = {name: [Vector((-place.x, place.y)) for place in line] for name, line in half.items()}
    places, slots, edges = [], {}, set()

    def slot(place):
        key = (round(place.x, 6), round(place.y, 6))
        if key not in slots:
            slots[key] = len(places)
            places.append(place.copy())
        return slots[key]

    named = {}
    for side, lines in ((1, half), (-1, mirrored)):
        for name, line in lines.items():
            own = [slot(place) for place in line]
            named[side, name] = own
            edges.update((one, other) for one, other in zip(own, own[1:]) if one != other)
    outline = [*half["neck"][::-1], *half["top"][1:], *half["cuff"][1:], *half["low"][1:], *half["hem"][1:]]
    whole = outline + [Vector((-place.x, place.y)) for place in reversed(outline)]
    segments = [(places[one], places[other]) for one, other in edges]
    rows = round(FLAT["long"] / (WOVEN * 0.866)) + 1
    wide = round(points_of()["cuff_top"].x / WOVEN) + 1
    for row in range(1, rows):
        for column in range(-wide, wide + 1):
            place = Vector(((column + (row % 2) / 2) * WOVEN, -row * WOVEN * 0.866))
            if is_inside(place, whole) and all(near_enough(place, one, other) for one, other in segments):
                slot(place)
    found, _, faces, came_from, _, _ = delaunay_2d_cdt(places, list(edges), [], 1, SAME)
    back = [min(own) if own else None for own in came_from]
    if None in back or len(found) != len(places):
        crossed = [tuple(round(value, 4) for value in place) for place, own in zip(found, back) if own is None]
        raise ValueError(f"the pattern's lines cross each other at {crossed[:6]}")
    kept = []
    for face in faces:
        middle = sum((found[corner] for corner in face), Vector((0, 0))) / len(face)
        if is_inside(middle, whole):
            kept.append((tuple(back[corner] for corner in face), dye_at(middle, drop)))
    seams = {index for (_, name), line in named.items() if name in ("top", "low") for index in line}
    return places, kept, seams


def near_enough(place, one, other):
    if abs(place.x - one.x) > 0.03 or abs(place.y - one.y) > 0.03:
        return True
    spot, share = intersect_point_line(place, one, other)
    spot = one if share < 0 else other if share > 1 else spot.to_2d()
    return (place - spot).length > WOVEN * KEEPS_OFF


def cut_shirt():
    front, back = panel(FLAT["neck_front"]), panel(FLAT["neck_back"])
    places = [(place, 1) for place in front[0]]
    seams = {(round(front[0][index].x, 6), round(front[0][index].y, 6)): index for index in front[2]}
    slots = []
    for index, place in enumerate(back[0]):
        met = seams.get((round(place.x, 6), round(place.y, 6))) if index in back[2] else None
        if met is None:
            met = len(places)
            places.append((place, -1))
        slots.append(met)
    faces = [(corners, dye) for corners, dye in front[1]] + [(tuple(slots[corner] for corner in reversed(corners)), dye) for corners, dye in back[1]]
    used = sorted({corner for corners, _ in faces for corner in corners})
    new = {old: index for index, old in enumerate(used)}
    sewn = {new[index] for index in front[2] if index in new}
    return {"places": [places[old] for old in used], "faces": [(tuple(new[corner] for corner in corners), dye) for corners, dye in faces], "seams": sewn}


def edging_at(place, side):
    drop = FLAT["neck_front"] if side > 0 else FLAT["neck_back"]
    if dye_at(place, drop) == "rib":
        return 1.0
    points = points_of()
    from_cuff = (points["cuff_top"] - Vector((abs(place.x), place.y))).dot(points["along"])
    return DOUBLED if place.y < TURNED_UP - FLAT["long"] or (abs(place.x) > FLAT["half_chest"] and from_cuff < TURNED_UP) else 0.0


def seam_lines():
    points = points_of()
    return [(points["neck"], points["shoulder"]), (points["shoulder"], points["cuff_top"]), (points["cuff_low"], points["armpit"]), (points["armpit"], points["hem"])]
