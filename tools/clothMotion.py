import array
import json
import os
import sys
from collections import Counter

import bpy

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from clothStuff import IN_MOTION, collides, is_cloth, is_cut_as, meets_only, pressing, with_groups

folder = sys.argv[sys.argv.index("--") + 1]
read = lambda name: json.load(open(os.path.join(folder, f"{name}.json")))
clip = read("clip")
LAST = clip["last"]
TORN_ABOVE = 1.9
WORN = ("shorts", "shirt")
IN_SHORTS = (0.7, 1.03)
SHORTS_ON_SKIN = 0.014
PC2_HEAD = 32
LOOKS_AT = 20
PRESSED_FOR = 0.5

for one in list(bpy.data.objects):
    bpy.data.objects.remove(one)
scene = bpy.context.scene
scene.render.fps = round(clip["perSecond"])
scene.frame_start, scene.frame_end = 0, LAST


def moving(name, without=()):
    own = read(name)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(own["places"], [], [face for index, face in enumerate(own["faces"]) if index not in without])
    piece = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(piece)
    if own["cut"]:
        is_cut_as(piece, own["cut"])
    with_groups(piece, own["groups"])
    cache = piece.modifiers.new("walks", "MESH_CACHE")
    cache.cache_format = "PC2"
    cache.filepath = os.path.join(folder, f"{name}.pc2")
    cache.frame_start = 0
    return piece


def pressed_together(own, keeps):
    count, slots = len(own["places"]), keeps[:: max(1, len(keeps) // LOOKS_AT)]
    seen = Counter()
    for slot in slots:
        flat = array.array("f")
        with open(os.path.join(folder, "skin.pc2"), "rb") as file:
            file.seek(PC2_HEAD + slot * count * 12)
            flat.frombytes(file.read(count * 12))
        seen.update(pressing([flat[at:at + 3] for at in range(0, len(flat), 3)], own["faces"]))
    found = {face for face, times in seen.items() if times >= PRESSED_FOR * len(slots)}
    print("MADE", len(found), "of", len(own["faces"]), "faces of the skin press on each other and stop no cloth", flush=True)
    return found


kept, keeps = {name: array.array("f") for name in WORN}, set(clip["keeps"])


def swung_over(first, last):
    own = read("skin")
    pressed = pressed_together(own, [frame for frame in clip["keeps"] if first <= frame <= last])
    in_shorts = {index for index, face in enumerate(own["faces"]) if all(IN_SHORTS[0] < own["places"][corner][2] < IN_SHORTS[1] for corner in face)}
    skin, seat = moving("skin", pressed), moving("skin", pressed | (set(range(len(own["faces"]))) - in_shorts))
    collides(skin)
    collides(seat, SHORTS_ON_SKIN)
    worn = [moving(name) for name in WORN]
    for piece in worn:
        is_cloth(piece, (first, last), IN_MOTION)
    meets_only(worn[0], [skin])
    meets_only(worn[1], [skin, seat])
    for frame in range(first, last + 1):
        scene.frame_set(frame)
        graph = bpy.context.evaluated_depsgraph_get()
        for name, piece in zip(WORN, worn):
            mesh = piece.evaluated_get(graph).data
            flat = array.array("f", [0.0]) * (len(mesh.vertices) * 3)
            mesh.vertices.foreach_get("co", flat)
            if not max(flat[2::3]) < TORN_ABOVE:
                sys.exit(f"the {name} was torn away at frame {frame}")
            if frame in keeps:
                kept[name].extend(flat)
        if frame % 20 == 0:
            print("MADE frame", frame, flush=True)
    for piece in (skin, seat, *worn):
        bpy.data.objects.remove(piece)


for first, following in zip(clip["takes"], [*clip["takes"][1:], LAST + 1]):
    swung_over(first, following - 1)
for name, flat in kept.items():
    with open(os.path.join(folder, f"{name}.swung"), "wb") as file:
        flat.tofile(file)
print("MADE", len(keeps), "frames of cloth in", os.path.basename(folder))
