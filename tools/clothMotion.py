import array
import json
import os
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from clothStuff import IN_MOTION, STUFF, collides, is_cloth, is_cut_as, with_groups

folder = sys.argv[sys.argv.index("--") + 1]
read = lambda name: json.load(open(os.path.join(folder, f"{name}.json")))
clip = read("clip")
LAST = clip["last"]
TORN_ABOVE = 1.9
PC2_HEAD = 32
NO_ROOM_WITHIN = STUFF["apart"] * 2
SAME_SPOT_WITHIN = 0.05
LOOKS_AT = 20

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


def pressed_together(own):
    count, slots = len(own["places"]), clip["keeps"][:: max(1, len(clip["keeps"]) // LOOKS_AT)]
    middle_of = lambda places, face: sum((places[corner] for corner in face), Vector()) / len(face)
    still = [Vector(place) for place in own["places"]]
    middles = [middle_of(still, face) for face in own["faces"]]
    found = set()
    for slot in slots:
        flat = array.array("f")
        with open(os.path.join(folder, "skin.pc2"), "rb") as file:
            file.seek(PC2_HEAD + slot * count * 12)
            flat.frombytes(file.read(count * 12))
        tree = BVHTree.FromPolygons([flat[at:at + 3] for at in range(0, len(flat), 3)], own["faces"], epsilon=NO_ROOM_WITHIN)
        found |= {one for one, other in tree.overlap(tree) if (middles[one] - middles[other]).length > SAME_SPOT_WITHIN}
    print("MADE", len(found), "of", len(own["faces"]), "faces of the skin press on each other and stop no cloth", flush=True)
    return found


pressed = pressed_together(read("skin"))
collides(moving("skin", pressed))
worn = [moving(name) for name in ("shorts", "shirt")]
for piece in worn:
    is_cloth(piece, (0, LAST), IN_MOTION)
collides(worn[0])

kept, keeps = {piece.name: array.array("f") for piece in worn}, set(clip["keeps"])
for frame in range(0, LAST + 1):
    scene.frame_set(frame)
    graph = bpy.context.evaluated_depsgraph_get()
    for piece in worn:
        mesh = piece.evaluated_get(graph).data
        flat = array.array("f", [0.0]) * (len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", flat)
        if not max(flat[2::3]) < TORN_ABOVE:
            sys.exit(f"the {piece.name} was torn away at frame {frame}")
        if frame in keeps:
            kept[piece.name].extend(flat)
    if frame % 20 == 0:
        print("MADE frame", frame, flush=True)
for name, flat in kept.items():
    with open(os.path.join(folder, f"{name}.swung"), "wb") as file:
        flat.tofile(file)
print("MADE", len(keeps), "frames of cloth in", os.path.basename(folder))
