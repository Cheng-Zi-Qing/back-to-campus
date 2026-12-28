import json
import sys

import bpy
from mathutils import Vector
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService

BUILD = {"gender": 1.0, "age": 0.5, "muscle": 0.62, "weight": 0.5, "proportions": 0.6, "height": 0.55}
RIG = "game_engine"

target = sys.argv[sys.argv.index("--") + 1]
macro = {**TargetService.get_default_macro_info_dict(), **BUILD}
body = HumanService.create_human(mask_helpers=False, detailed_helpers=True, extra_vertex_groups=False, feet_on_ground=False, macro_detail_dict=macro)
TargetService.bake_targets(body)
rig = HumanService.add_builtin_rig(body, RIG)
bpy.context.view_layer.update()
names = [group.name for group in body.vertex_groups]
JOINTS = {"upperarm": "shoulder", "lowerarm": "elbow", "hand": "hand", "thigh": "upper-leg", "calf": "knee", "foot": "ankle"}
AT_MOST_APART = 0.005
places_of = {name: [] for name in names if name.startswith("joint-")}
for vertex in body.data.vertices:
    for held in vertex.groups:
        if names[held.group] in places_of:
            places_of[names[held.group]].append(body.matrix_world @ vertex.co)
for side in ("l", "r"):
    for bone, joint in JOINTS.items():
        marks = places_of.get(f"joint-{side}-{joint}")
        if not marks:
            sys.exit(f"the body has no mark for joint-{side}-{joint}: its bones would be those of another build")
        apart = (rig.matrix_world @ rig.data.bones[f"{bone}_{side}"].head_local - sum(marks, Vector()) / len(marks)).length
        if apart > AT_MOST_APART:
            sys.exit(f"{bone}_{side} is {apart * 100:.1f} cm from its mark in the body")
flesh = names.index("body")
bones = {bone.name: list(rig.matrix_world @ bone.head_local) for bone in rig.data.bones}
kept = {}
for vertex in body.data.vertices:
    if any(held.group == flesh for held in vertex.groups):
        kept[vertex.index] = len(kept)
places = [None] * len(kept)
weights = [None] * len(kept)
for vertex in body.data.vertices:
    if vertex.index in kept:
        places[kept[vertex.index]] = list(body.matrix_world @ vertex.co)
        weights[kept[vertex.index]] = [[names[held.group], held.weight] for held in vertex.groups if names[held.group] in bones and held.weight > 0]
faces = [[kept[index] for index in face.vertices] for face in body.data.polygons if all(index in kept for index in face.vertices)]
with open(target, "w") as file:
    json.dump({"bones": bones, "places": places, "weights": weights, "faces": faces}, file)
