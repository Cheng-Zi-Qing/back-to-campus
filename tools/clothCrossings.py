import array
import json
import os
import sys

from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = sys.argv[sys.argv.index("--") + 1]
AT_MOST = {"shirt through itself": 20, "body through shorts": 20, "shorts through shirt": 20}
EVERY = 15
FROM = 20
PC2_HEAD = 32
read = lambda name: json.load(open(os.path.join(folder, f"{name}.json")))
clip = read("clip")
FIRST = clip["leadIn"] + clip["frames"] * (clip["loops"] - 1) - FROM
three_cornered = lambda faces: [(face[0], face[at], face[at + 1]) for face in faces for at in range(1, len(face) - 1)]
pieces = {name: {"places": own["places"], "faces": three_cornered(own["faces"])} for name, own in ((name, read(name)) for name in ("skin", "shorts", "shirt"))}


def kept(name, frame):
    count = len(pieces[name]["places"])
    file_name, start = (f"{name}.pc2", PC2_HEAD + (FIRST + frame) * count * 12) if name == "skin" else (f"{name}.swung", frame * count * 12)
    flat = array.array("f")
    with open(os.path.join(folder, file_name), "rb") as file:
        file.seek(start)
        flat.frombytes(file.read(count * 12))
    return [Vector(flat[index:index + 3]) for index in range(0, len(flat), 3)]


def crossings(places, one, other):
    trees = [BVHTree.FromPolygons(places[name], pieces[name]["faces"]) for name in (one, other)]
    faces = pieces[one]["faces"]
    pairs = trees[0].overlap(trees[1])
    if one == other:
        pairs = [(a, b) for a, b in pairs if a < b and not set(faces[a]) & set(faces[b])]
    return [sum((places[one][corner] for corner in faces[a]), Vector()) / 3 for a, _ in pairs]


def said(when, places):
    found = {}
    for what, (one, other) in {"shirt through itself": ("shirt", "shirt"), "body through shorts": ("skin", "shorts"), "shorts through shirt": ("shorts", "shirt")}.items():
        spots = crossings(places, one, other)
        heights = [spot.z for spot in spots]
        where = f", {min(heights):.2f} to {max(heights):.2f} m up" if spots else ""
        print(f"CROSSINGS {when}, {what}: {len(spots)}{where}")
        found[what] = len(spots)
    return found


counts = [said("draped", {name: [Vector(place) for place in own["places"]] for name, own in pieces.items()})]
if os.path.exists(os.path.join(folder, "shirt.swung")) and "still" not in sys.argv:
    frames = os.path.getsize(os.path.join(folder, "shirt.swung")) // (len(pieces["shirt"]["places"]) * 12)
    counts += [said(f"walking, frame {frame}", {name: kept(name, frame) for name in pieces}) for frame in range(FROM, frames, EVERY)]
for what, most in AT_MOST.items():
    worst = max(found[what] for found in counts)
    print("CROSSINGS", "PASSED" if worst <= most else "NOT PASSED", f"{what}: {worst}, at most {most}")
