import array
import heapq
import json
import os
import sys

from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = sys.argv[sys.argv.index("--") + 1]
AT_MOST = {"shirt through itself": 20, "shorts through themselves": 20, "body through shorts": 20, "shorts through shirt": 20, "body through shirt": 20}
SLEEVE_FREE_FOR = 0.09
SHARP = 0.5
CRUMPLED_AT_MOST = 0.05
HEM_SIDES = {"above": 0.06, "beside": 0.15, "at most": 0.03}
SEAT = {"cheek": (0.04, 0.12), "body": (0.82, 1.02), "shorts": (0.62, 0.98), "row": 0.012, "under": 0.15}
ACROSS = 0.004
SEAT_WITHIN = 0.05
TUCKS_IN = 0.015
CROTCH_BELOW = 0.05
SHIRT_BELOW_SEAT = 0.07
CLIPS = ("walk", "kick", "holds")
asked = [name for name in CLIPS if name in sys.argv[sys.argv.index("--") + 2:]] or CLIPS
LOOKS_AT = 12
PC2_HEAD = 32
read = lambda name, clip=CLIPS[0]: json.load(open(os.path.join(folder, clip, f"{name}.json")))
three_cornered = lambda faces: [(face[0], face[at], face[at + 1]) for face in faces for at in range(1, len(face) - 1)]
pieces = {name: {"places": own["places"], "faces": three_cornered(own["faces"])} for name, own in ((name, read(name)) for name in ("skin", "shorts", "shirt"))}


def kept(name, clip, slot):
    count = len(pieces[name]["places"])
    file_name, start = (f"{name}.pc2", PC2_HEAD + read("clip", clip)["keeps"][slot] * count * 12) if name == "skin" else (f"{name}.swung", slot * count * 12)
    flat = array.array("f")
    with open(os.path.join(folder, clip, file_name), "rb") as file:
        file.seek(start)
        flat.frombytes(file.read(count * 12))
    return [Vector(flat[index:index + 3]) for index in range(0, len(flat), 3)]


drawn = set(read("skin")["drawn"])
looked_at = {name: own["faces"] if name != "skin" else [face for face in own["faces"] if drawn.issuperset(face)] for name, own in pieces.items()}


def crossings(places, one, other):
    trees = [BVHTree.FromPolygons(places[name], looked_at[name]) for name in (one, other)]
    faces = looked_at[one]
    pairs = trees[0].overlap(trees[1])
    if one == other:
        pairs = [(a, b) for a, b in pairs if a < b and not set(faces[a]) & set(faces[b])]
    return [sum((places[one][corner] for corner in faces[a]), Vector()) / 3 for a, _ in pairs]


def rims_of(faces):
    met = {}
    for face in faces:
        for at in range(3):
            edge = frozenset((face[at], face[(at + 1) % 3]))
            met[edge] = met.get(edge, 0) + 1
    beside = {}
    for one, other in (tuple(edge) for edge, times in met.items() if times == 1):
        beside.setdefault(one, []).append(other)
        beside.setdefault(other, []).append(one)
    rims, left = [], set(beside)
    while left:
        rim, waiting = set(), [left.pop()]
        while waiting:
            point = waiting.pop()
            rim.add(point)
            waiting += [other for other in beside[point] if other not in rim]
        left -= rim
        rims.append(rim)
    return rims


def two_steps(faces, count):
    beside = [set() for _ in range(count)]
    for face in faces:
        for corner in face:
            beside[corner].update(face)
    return [set().union(*(beside[other] for other in own)) for own in beside]


shirt = pieces["shirt"]
draped = [Vector(place) for place in shirt["places"]]
rims = [rim for rim in rims_of(shirt["faces"]) if len(rim) > 12]
mean = lambda rim, axis: sum(draped[point][axis] for point in rim) / len(rim)
hem = min(rims, key=lambda rim: mean(rim, 2))
cuffs = {"left": max(rims, key=lambda rim: mean(rim, 0)), "right": min(rims, key=lambda rim: mean(rim, 0))}
reach = two_steps(shirt["faces"], len(draped))


def free_for(places, cuff):
    far, waiting, done = {point: 0.0 for point in hem}, [(0.0, point) for point in hem], set()
    while waiting:
        way, point = heapq.heappop(waiting)
        if point in done:
            continue
        done.add(point)
        for other in reach[point]:
            longer = way + (places[other] - places[point]).length
            if longer < far.get(other, 9):
                far[other] = longer
                heapq.heappush(waiting, (longer, other))
    straight = lambda point: min((places[point] - places[other]).length for other in hem)
    return min((far[point] - straight(point)) / 2 for point in cuff)


def edges_between(faces):
    met = {}
    for index, face in enumerate(faces):
        for at in range(3):
            met.setdefault(frozenset((face[at], face[(at + 1) % 3])), []).append(index)
    return [pair for pair in met.values() if len(pair) == 2]


FOLDED_AT = {name: edges_between(pieces[name]["faces"]) for name in ("shorts", "shirt")}


def crumpled(name, places):
    out = [(places[b] - places[a]).cross(places[c] - places[a]).normalized() for a, b, c in pieces[name]["faces"]]
    return sum(out[one].dot(out[other]) < SHARP for one, other in FOLDED_AT[name]) / len(FOLDED_AT[name])


def hem_sides_crumpled():
    lowest = min(draped[point].z for point in hem)
    out = [(draped[b] - draped[a]).cross(draped[c] - draped[a]).normalized() for a, b, c in shirt["faces"]]
    middle = lambda face: sum((draped[corner] for corner in shirt["faces"][face]), Vector()) / 3
    worst = 0
    for sign in (1, -1):
        near = [(one, other) for one, other in FOLDED_AT["shirt"] if middle(one).z < lowest + HEM_SIDES["above"] and middle(one).x * sign > HEM_SIDES["beside"]]
        worst = max(worst, sum(out[one].dot(out[other]) < SHARP for one, other in near) / len(near))
    print("CROSSINGS", "PASSED" if worst <= HEM_SIDES["at most"] else "NOT PASSED", f"the hem of the shirt folded sharply at the worse side: {worst:.1%} of the threads, at most {HEM_SIDES['at most']:.0%}")


def said(when, places):
    found = {f"{name} crumpled": crumpled(name, places[name]) for name in FOLDED_AT}
    print(f"CROSSINGS {when}, sharply folded: " + ", ".join(f"{found[f'{name} crumpled']:.1%} of the {name}" for name in FOLDED_AT))
    for what, (one, other) in {"shirt through itself": ("shirt", "shirt"), "shorts through themselves": ("shorts", "shorts"), "body through shorts": ("skin", "shorts"), "shorts through shirt": ("shorts", "shirt"), "body through shirt": ("skin", "shirt")}.items():
        spots = crossings(places, one, other)
        heights = [spot.z for spot in spots]
        where = f", {min(heights):.2f} to {max(heights):.2f} m up" if spots else ""
        print(f"CROSSINGS {when}, {what}: {len(spots)}{where}")
        found[what] = len(spots)
    for side, cuff in cuffs.items():
        found[side] = free_for(places["shirt"], cuff)
        print(f"CROSSINGS {when}, {side} sleeve free of the side for {found[side] * 100:.1f} cm")
    return found


def beside(piece):
    near = [[] for _ in piece["places"]]
    for face in piece["faces"]:
        for corner in face:
            near[corner] += [piece["places"][other] for other in face]
    return near


def steps_from(rim, near):
    steps, waiting = {point: 0 for point in rim}, list(rim)
    for point in waiting:
        for other in near[point]:
            if other not in steps:
                steps[other] = steps[point] + 1
                waiting.append(other)
    return steps


def between_the_legs(piece):
    near = [set() for _ in piece["places"]]
    for face in piece["faces"]:
        for corner in face:
            near[corner].update(face)
    rims = sorted((rim for rim in rims_of(piece["faces"]) if len(rim) > 12), key=lambda rim: sum(piece["places"][point][2] for point in rim) / len(rim))
    one, other = (steps_from(rim, near) for rim in rims[:2])
    return [point for point in one if one[point] == other.get(point)]


def seat_said():
    behind = lambda name, low, high: [(-place[1], place[2]) for place in pieces[name]["places"] if SEAT["cheek"][0] < abs(place[0]) < SEAT["cheek"][1] and low < place[2] < high]
    fullest = lambda name: max(behind(name, *SEAT["body" if name == "skin" else "shorts"]))
    (_, body_at), (out, shorts_at) = fullest("skin"), fullest("shorts")
    under = max(back for back, _ in behind("shorts", body_at - SEAT["under"] - SEAT["row"], body_at - SEAT["under"] + SEAT["row"]))
    body_crotch = min(place[2] for place, near in zip(pieces["skin"]["places"], beside(pieces["skin"])) if any(other[0] > ACROSS for other in near) and any(other[0] < -ACROSS for other in near))
    shorts_crotch = min(pieces["shorts"]["places"][point][2] for point in between_the_legs(pieces["shorts"]))
    hem_at = min(place[2] for place in pieces["shirt"]["places"] if place[1] < 0 and SEAT["cheek"][0] < abs(place[0]) < SEAT["cheek"][1])
    rows = [
        ("the seat of the shorts away from the body's own", abs(shorts_at - body_at), SEAT_WITHIN, False), ("the shorts tuck in under the seat", out - under, TUCKS_IN, True),
        ("the crotch of the shorts below the body's", body_crotch - shorts_crotch, CROTCH_BELOW, False), ("the shirt hangs below the seat", body_at - hem_at, SHIRT_BELOW_SEAT, False),
    ]
    for what, found, limit, at_least in rows:
        print("CROSSINGS", "PASSED" if (found >= limit if at_least else found <= limit) else "NOT PASSED", f"{what}: {found * 100:.1f} cm, at {'least' if at_least else 'most'} {limit * 100:.1f}")


seat_said()
hem_sides_crumpled()
counts = [said("draped", {name: [Vector(place) for place in own["places"]] for name, own in pieces.items()})]
for clip in asked if "still" not in sys.argv else ():
    if not os.path.exists(os.path.join(folder, clip, "shirt.swung")):
        sys.exit(f"CROSSINGS NOT PASSED: no cloth was made for {clip}")
    slots = len(read("clip", clip)["keeps"])
    counts += [said(f"{clip} {slot}", {name: kept(name, clip, slot) for name in pieces}) for slot in range(0, slots, max(1, slots // LOOKS_AT))]
for what, most in AT_MOST.items():
    worst = max(found[what] for found in counts)
    print("CROSSINGS", "PASSED" if worst <= most else "NOT PASSED", f"{what}: {worst}, at most {most}")
for name in FOLDED_AT:
    worst = max(found[f"{name} crumpled"] for found in counts)
    print("CROSSINGS", "PASSED" if worst <= CRUMPLED_AT_MOST else "NOT PASSED", f"{name} folded sharper than 60 degrees: {worst:.1%} of the threads, at most {CRUMPLED_AT_MOST:.0%}")
least = min(found[side] for found in counts for side in cuffs)
print("CROSSINGS", "PASSED" if least >= SLEEVE_FREE_FOR else "NOT PASSED", f"sleeve free of the side: {least * 100:.1f} cm, at least {SLEEVE_FREE_FOR * 100:.0f}")
