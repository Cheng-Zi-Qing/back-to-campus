import json
import math
import os
import sys

import bmesh
import bpy
import numpy
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from clothStuff import IN_MOTION, collides, is_cloth, is_cut_as, pressing, with_groups
from shirtPattern import cut_shirt, edging_at, seam_lines
from shortsPattern import cut_shorts, is_turned_up
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

BUILD = {"gender": 1.0, "age": 0.5, "muscle": 0.62, "weight": 0.5, "proportions": 0.6, "height": 0.55}
LENGTHS = {"measure-upperarm-length-incr": 0.58, "measure-lowerleg-height-decr": 0.5, "measure-neck-height-incr": 0.4}
BOTH_SIDES = {"upperarm-muscle-incr": 0.1, "upperleg-muscle-incr": 0.4, "upperleg-fat-incr": 0.35, "lowerarm-muscle-incr": 0.7, "lowerarm-fat-incr": 0.2}
GIRTHS = {"measure-knee-circ-incr": 0.6, "measure-calf-circ-incr": 0.27, "measure-ankle-circ-incr": 0.25, "head-scale-horiz-incr": 0.22, "measure-neck-circ-incr": 0.7, **{f"{side}-{name}": share for side in ("l", "r") for name, share in BOTH_SIDES.items()}}
FACE = {
    "mouth-lowerlip-middle-up": 0.45, "mouth-upperlip-middle-down": 0.3, "mouth-lowerlip-volume-decr": 0.5, "mouth-upperlip-volume-decr": 0.35, "mouth-trans-backward": 0.35,
    "head-rectangular": 0.3, "chin-prominent-incr": 0.35, "chin-width-incr": 0.25, "l-cheek-bones-incr": 0.35, "r-cheek-bones-incr": 0.35, "l-cheek-volume-decr": 0.3, "r-cheek-volume-decr": 0.3,
}
RIG = "game_engine"
JOINTS = {"upperarm": "shoulder", "lowerarm": "elbow", "hand": "hand", "thigh": "upper-leg", "calf": "knee", "foot": "ankle"}
AT_MOST_APART = 0.005
POSED_AT = 140
SETTLED_AT = 210
STANCE = {"arm_out": 20, "arm_ahead": 5, "elbow": 16, "forearm_out": 5, "palm_back": 12, "hand_follows": 0.6, "foot_out": 7, "ankle_aside": 0.108}
BENDS = {"index": (18, 24, 10), "middle": (22, 27, 12), "ring": (25, 29, 14), "pinky": (27, 30, 15)}
BELOW_THE_ELBOW = ("lowerarm", "hand", "index", "middle", "ring", "pinky", "thumb")
THUMB_CURLS = (0, 8, 10)
GATHERS = {"index": 0.75, "middle": 0.0, "ring": 0.75, "pinky": 0.8, "thumb": 0.45}
PUT_ON = {"neck": 1.55, "middle": -0.022, "trunk": (0.15, 0.16), "sleeve": (0.075, 0.105), "trunk_to": 0.24, "sleeve_from": 0.34}
DRAWS_IN = {"turns": 1500, "share": 1.0, "looks_every": 10, "looks_within": 0.05, "off_skin": 0.006, "stays_open": 0.9}
ARMS_UP = 25
HELD_UNTIL = 40
WEIGHTS_SPREAD = 12
GROUPS = ("edging", "ribbed", "pinned")
WORN_ABOVE = 1.4
COLLAR_SMOOTHED = 14
WORN = {"waist": 0.98, "trunk": (0.172, 0.128), "trunk_middle": -0.022, "leg_aside": 0.113, "leg": (0.107, 0.12), "leg_middle": -0.018, "legs_part": (0.08, 0.22), "held_down_to": 0.03}
HEMMED = 0.4
SAME_PLACE = 1e-6
SOCK = {"top": 0.285, "thick": 0.0035, "stripes": ((0.253, 0.265, "side"), (0.233, 0.245, "stripe")), "bottom": 0.03}
DYES = ("own", "stripe", "sock", "side", "rib")

target = sys.argv[sys.argv.index("--") + 1]


def make_body():
    macro = {**TargetService.get_default_macro_info_dict(), **BUILD}
    body = HumanService.create_human(mask_helpers=False, detailed_helpers=True, extra_vertex_groups=False, feet_on_ground=False, macro_detail_dict=macro)
    for name, value in {**LENGTHS, **GIRTHS, **FACE}.items():
        TargetService.load_target(body, TargetService.target_full_path(name), weight=value)
    TargetService.bake_targets(body)
    rig = HumanService.add_builtin_rig(body, RIG)
    bpy.context.view_layer.update()
    names = [group.name for group in body.vertex_groups]
    marks = {}
    for vertex in body.data.vertices:
        for held in vertex.groups:
            if names[held.group].startswith("joint-"):
                marks.setdefault(names[held.group], []).append(vertex.co.copy())
    for side in ("l", "r"):
        for bone, joint in JOINTS.items():
            own = marks.get(f"joint-{side}-{joint}")
            if not own:
                sys.exit(f"the body has no mark for joint-{side}-{joint}: its bones would be those of another build")
            apart = (rig.data.bones[f"{bone}_{side}"].head_local - sum(own, Vector()) / len(own)).length
            if apart > AT_MOST_APART:
                sys.exit(f"{bone}_{side} is {apart * 100:.1f} cm from its mark in the body")
    flesh = names.index("body")
    helpers = {vertex.index for vertex in body.data.vertices if all(held.group != flesh for held in vertex.groups)}
    shape = bmesh.new()
    shape.from_mesh(body.data)
    shape.verts.ensure_lookup_table()
    bmesh.ops.delete(shape, geom=[vertex for vertex in shape.verts if vertex.index in helpers], context="VERTS")
    low = min(vertex.co.z for vertex in shape.verts)
    shape.to_mesh(body.data)
    shape.free()
    for one in (body.data, rig.data):
        one.transform(Matrix.Translation((0, 0, -low)))
    for polygon in body.data.polygons:
        polygon.use_smooth = True
    bpy.context.view_layer.update()
    return body, rig


def head_of(rig, name):
    return rig.pose.bones[name].head.copy()


def turn(rig, name, turned, at=None):
    bone = rig.pose.bones[name]
    middle = Matrix.Translation(at or bone.head)
    bone.matrix = middle @ turned.to_matrix().to_4x4() @ middle.inverted() @ bone.matrix
    bpy.context.view_layer.update()


def aim(rig, name, child, way, share=1.0):
    now = (head_of(rig, child) - head_of(rig, name)).normalized()
    turn(rig, name, Quaternion().slerp(now.rotation_difference(way.normalized()), share))


def palm_of(rig, side):
    wrist, index, middle, pinky = (head_of(rig, f"{name}_{side}") for name in ("hand", "index_01", "middle_01", "pinky_01"))
    flexes = (head_of(rig, f"middle_03_{side}") - head_of(rig, f"middle_02_{side}")).normalized() - (head_of(rig, f"middle_02_{side}") - middle).normalized()
    palm = (pinky - index).cross(middle - wrist).normalized()
    return palm if palm.dot(flexes) > 0 else -palm


def stand(rig):
    around = lambda degrees: math.radians(degrees)
    for side, sign in (("l", 1), ("r", -1)):
        out, ahead = around(STANCE["arm_out"]), around(STANCE["arm_ahead"])
        aim(rig, f"upperarm_{side}", f"lowerarm_{side}", Vector((sign * math.sin(out), -math.sin(ahead), -math.cos(out))))
        out, bent = around(STANCE["forearm_out"]), around(STANCE["elbow"])
        aim(rig, f"lowerarm_{side}", f"hand_{side}", Vector((sign * math.sin(out), -math.sin(bent), -math.cos(bent))))
        way = (head_of(rig, f"hand_{side}") - head_of(rig, f"lowerarm_{side}")).normalized()
        wanted = Vector((-sign * math.cos(around(STANCE["palm_back"])), math.sin(around(STANCE["palm_back"])), 0))
        for name, share in ((f"lowerarm_{side}", 0.5), (f"hand_{side}", 1.0)):
            flat = [(one - way * one.dot(way)).normalized() for one in (palm_of(rig, side), wanted)]
            twist = math.atan2(flat[0].cross(flat[1]).dot(way), flat[0].dot(flat[1]))
            turn(rig, name, Quaternion(way, twist * share))
        aim(rig, f"hand_{side}", f"middle_01_{side}", way, STANCE["hand_follows"])
        palm = palm_of(rig, side)
        middle = (head_of(rig, f"middle_02_{side}") - head_of(rig, f"middle_01_{side}")).normalized()
        for finger in GATHERS:
            own = (head_of(rig, f"{finger}_02_{side}") - head_of(rig, f"{finger}_01_{side}")).normalized()
            flat = [(one - palm * one.dot(palm)).normalized() for one in (own, middle)]
            apart = math.atan2(flat[0].cross(flat[1]).dot(palm), flat[0].dot(flat[1]))
            turn(rig, f"{finger}_01_{side}", Quaternion(palm, apart * GATHERS[finger]))
            for joint in (1, 2, 3):
                tail = rig.pose.bones[f"{finger}_0{joint}_{side}"]
                along = (tail.tail - tail.head).normalized()
                bent = math.degrees(math.asin(along.dot(palm)))
                curl = THUMB_CURLS[joint - 1] if finger == "thumb" else sum(BENDS[finger][:joint]) - bent
                print(f"MADE {finger} {joint} on the {side}: bent {bent:.0f} by the model, turned {curl:.0f}")
                turn(rig, f"{finger}_0{joint}_{side}", Quaternion(along.cross(palm).normalized(), around(curl)))
        hip, long = head_of(rig, f"thigh_{side}"), sum((head_of(rig, f"{a}_{side}") - head_of(rig, f"{b}_{side}")).length for a, b in (("thigh", "calf"), ("calf", "foot")))
        foot_way = (head_of(rig, f"ball_{side}") - head_of(rig, f"foot_{side}")).normalized()
        down = Vector((sign * STANCE["ankle_aside"] - hip.x, 0.01, -long))
        aim(rig, f"thigh_{side}", f"calf_{side}", down)
        aim(rig, f"calf_{side}", f"foot_{side}", down + Vector((0, 0.02, 0)))
        now = (head_of(rig, f"ball_{side}") - head_of(rig, f"foot_{side}")).normalized()
        turn(rig, f"foot_{side}", now.rotation_difference(foot_way))
        yaw = math.atan2(sign * foot_way.x, -foot_way.y) - around(STANCE["foot_out"])
        turn(rig, f"foot_{side}", Quaternion(Vector((0, 0, 1)), -sign * yaw))


def own_weights(body):
    names = [group.name for group in body.vertex_groups]
    return [{names[held.group]: held.weight for held in vertex.groups if held.weight > 0 and names[held.group] in bones} for vertex in body.data.vertices]


def kind_of(weights):
    most = max(weights, key=weights.get) if weights else ""
    return most.rsplit("_", 1)[0] if most[-2:] in ("_l", "_r") else most


def cut(shape, at, normal, clears=True, faces=None):
    chosen = faces if faces is not None else list(shape.faces)
    geometry = set(chosen) | {edge for face in chosen for edge in face.edges} | {vertex for face in chosen for vertex in face.verts}
    bmesh.ops.bisect_plane(shape, geom=list(geometry), plane_co=at, plane_no=normal, clear_outer=clears, dist=1e-5)


def piece_of(body, name, kinds):
    weights = own_weights(body)
    kept = {index for index, held in enumerate(weights) if kind_of(held) in kinds}
    piece = body.copy()
    piece.data = body.data.copy()
    piece.name = name
    piece.modifiers.clear()
    bpy.context.collection.objects.link(piece)
    shape = bmesh.new()
    shape.from_mesh(piece.data)
    shape.verts.ensure_lookup_table()
    bmesh.ops.delete(shape, geom=[vertex for vertex in shape.verts if vertex.index not in kept], context="VERTS")
    return piece, shape


def face_outwards(shape):
    bmesh.ops.recalc_face_normals(shape, faces=list(shape.faces))
    centre = sum((vertex.co for vertex in shape.verts), Vector()) / len(shape.verts)
    outwards = sum(face.normal.dot((face.calc_center_median() - centre) * Vector((1, 1, 0))) * face.calc_area() for face in shape.faces)
    if outwards < 0:
        bmesh.ops.reverse_faces(shape, faces=list(shape.faces))


def crossing(places, faces):
    tree = BVHTree.FromPolygons(places, faces)
    return [(one, other) for one, other in tree.overlap(tree) if one < other and not set(faces[one]) & set(faces[other])]


def ramp(value, low, high):
    share = min(1, max(0, (value - low) / (high - low)))
    return share * share * (3 - 2 * share)


def full_at(place, seams):
    share = ramp(abs(place.x), PUT_ON["trunk_to"], PUT_ON["sleeve_from"])
    thick, over = (PUT_ON["trunk"][at] * (1 - share) + PUT_ON["sleeve"][at] * share for at in (0, 1))
    near = min((place - one.lerp(other, min(1, max(0, (place - one).dot(other - one) / (other - one).length_squared)))).length for one, other in seams)
    return thick * math.sqrt(1 - (1 - min(1, near / over)) ** 2)


def outer_side(pieces):
    places, faces = [], []
    for piece in pieces:
        shown = piece.evaluated_get(bpy.context.evaluated_depsgraph_get())
        faces += [tuple(corner + len(places) for corner in polygon.vertices) for polygon in shown.data.polygons]
        places += [vertex.co.copy() for vertex in shown.data.vertices]
    return BVHTree.FromPolygons(places, faces)


def laid_flat(faces, lengths):
    long = lambda one, other: lengths[min(one, other), max(one, other)]
    tips = {}
    for corners in faces:
        for at in range(3):
            one, other, tip = (corners[(at + step) % 3] for step in range(3))
            tips.setdefault((min(one, other), max(one, other)), []).append(tip)
    across = {}
    for (one, other), met in tips.items():
        if len(met) == 2 and met[0] != met[1]:
            base = long(one, other)
            spots = []
            for tip in met:
                along = (long(one, tip) ** 2 - long(other, tip) ** 2 + base ** 2) / (2 * base)
                spots.append((along, math.sqrt(max(0, long(one, tip) ** 2 - along ** 2))))
            across[min(met), max(met)] = math.hypot(spots[0][0] - spots[1][0], spots[0][1] + spots[1][1])
    return {pair: apart for pair, apart in across.items() if pair not in lengths}


def drawn_in(places, lengths, faces, over):
    flat = laid_flat(faces, lengths)
    edges = numpy.array(sorted(lengths) + sorted(flat))
    one, other = edges[:, 0], edges[:, 1]
    threads = len(lengths)
    long = numpy.array([lengths[pair] for pair in sorted(lengths)] + [flat[pair] * DRAWS_IN["stays_open"] for pair in sorted(flat)])
    at = numpy.array([list(place) for place in places])
    met = numpy.bincount(edges.ravel(), minlength=len(at))[:, None]
    tree = outer_side(over)
    for turn_at in range(DRAWS_IN["turns"]):
        way = at[other] - at[one]
        now = numpy.maximum(numpy.linalg.norm(way, axis=1), SAME_PLACE)
        off = now - long
        off[threads:] = numpy.minimum(off[threads:], 0)
        pull = way * (off / now / 2)[:, None]
        moved = numpy.zeros_like(at)
        numpy.add.at(moved, one, pull)
        numpy.add.at(moved, other, -pull)
        at = at + moved / met * DRAWS_IN["share"]
        if turn_at % DRAWS_IN["looks_every"] == 0 or turn_at == DRAWS_IN["turns"] - 1:
            for index, place in enumerate(at):
                spot, normal, _, away = tree.find_nearest(Vector(place), DRAWS_IN["looks_within"])
                if spot is not None and (Vector(place) - spot).dot(normal) < DRAWS_IN["off_skin"]:
                    at[index] = spot + normal * DRAWS_IN["off_skin"]
    off = numpy.abs(numpy.linalg.norm(at[other] - at[one], axis=1) / long - 1)[:threads]
    print(f"MADE drawn in: half of the threads within {numpy.median(off):.1%} of the pattern, nine in ten within {numpy.quantile(off, 0.9):.1%}")
    return [Vector(place) for place in at]


def sewn_piece(name, mesh, faces):
    dyes = mesh.attributes.new("dye", "INT", "FACE")
    for face, (_, dye) in zip(dyes.data, faces):
        face.value = DYES.index(dye)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    piece = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(piece)
    return piece


def make_shirt(body, shorts):
    pattern = cut_shirt()
    seams = seam_lines()
    around = [(Vector((abs(place.x), place.y)), side) for place, side in pattern["places"]]
    put_on = [Vector((place.x, PUT_ON["middle"] - side * full_at(near, seams) * (index not in pattern["seams"]), PUT_ON["neck"] + place.y)) for index, ((place, side), (near, _)) in enumerate(zip(pattern["places"], around))]
    edges = {tuple(sorted((corners[at], corners[(at + 1) % 3]))) for corners, _ in pattern["faces"] for at in range(3)}
    put_on = drawn_in(put_on, {(one, other): (pattern["places"][one][0] - pattern["places"][other][0]).length for one, other in edges}, [corners for corners, _ in pattern["faces"]], [body, shorts])
    mesh = bpy.data.meshes.new("shirt")
    mesh.from_pydata(put_on, [], [corners for corners, _ in pattern["faces"]])
    piece = sewn_piece("shirt", mesh, pattern["faces"])
    is_cut_as(piece, [Vector((place.x, 0, place.y)) for place, _ in pattern["places"]])
    give_weights(piece, body)
    shares = [edging_at(place, side) for place, side in pattern["places"]]
    with_groups(piece, {"edging": [(index, share) for index, share in enumerate(shares) if share > 0], "ribbed": [(index, 1) for index, share in enumerate(shares) if share == 1]})
    return piece


def give_weights(piece, body):
    shown = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    places, faces = [vertex.co.copy() for vertex in shown.data.vertices], [tuple(polygon.vertices) for polygon in shown.data.polygons]
    tree, held = BVHTree.FromPolygons(places, faces), own_weights(body)
    own = []
    for vertex in piece.data.vertices:
        spot, _, face, _ = tree.find_nearest(vertex.co)
        near = [(corner, 1 / ((places[corner] - spot).length + 1e-4)) for corner in faces[face]]
        shares = {}
        for corner, share in near:
            for name, weight in held[corner].items():
                shares[name] = shares.get(name, 0) + weight * share
        own.append({name: weight / sum(shares.values()) for name, weight in shares.items()})
    beside = [[] for _ in own]
    for edge in piece.data.edges:
        one, other = edge.vertices
        beside[one].append(other)
        beside[other].append(one)
    for _ in range(WEIGHTS_SPREAD):
        own = [{name: 0.5 * own[index].get(name, 0) + 0.5 * sum(own[other].get(name, 0) for other in near) / len(near) for name in set(own[index]).union(*(own[other] for other in near))} for index, near in enumerate(beside)]
    for index, shares in enumerate(own):
        for name, share in shares.items():
            if share > 0.002:
                (piece.vertex_groups.get(name) or piece.vertex_groups.new(name=name)).add([index], share, "REPLACE")


def worn_at(point):
    front = -1 if point["panel"] == "front" else 1
    turn = math.pi / 2 * point["share"]
    trunk = Vector((WORN["trunk"][0] * math.cos(turn), WORN["trunk_middle"] + front * WORN["trunk"][1] * math.sin(turn)))
    leg = Vector((WORN["leg_aside"] + WORN["leg"][0] * math.cos(2 * turn), WORN["leg_middle"] + front * WORN["leg"][1] * math.sin(2 * turn)))
    flat = trunk.lerp(leg, ramp(point["down"], *WORN["legs_part"]))
    if point["seam"] == "middle":
        flat.x = 0
    return Vector((point["side"] * flat.x, flat.y, WORN["waist"] - point["down"]))


def make_shorts(body):
    pattern = cut_shorts()
    worn = drawn_in([worn_at(point) for point in pattern["points"]], pattern["lengths"], [corners for corners, _ in pattern["faces"]], [body])
    mesh = bpy.data.meshes.new("shorts")
    mesh.from_pydata(worn, [], [corners for corners, _ in pattern["faces"]])
    piece = sewn_piece("shorts", mesh, pattern["faces"])
    give_weights(piece, body)
    points = list(enumerate(pattern["points"]))
    with_groups(piece, {"edging": [(index, HEMMED) for index, point in points if is_turned_up(point)], "ribbed": [], "pinned": [(index, 1) for index, point in points if point["down"] < WORN["held_down_to"]]})
    return piece


def make_socks(body):
    piece, shape = piece_of(body, "socks", {"calf", "foot"})
    cut(shape, (0, 0, SOCK["top"]), (0, 0, 1))
    cut(shape, (0, 0, SOCK["bottom"]), (0, 0, -1))
    bmesh.ops.subdivide_edges(shape, edges=list(shape.edges), cuts=1, use_grid_fill=True, smooth=0.8)
    for low, high, _ in SOCK["stripes"]:
        for level in (low, high):
            cut(shape, (0, 0, level), (0, 0, 1), clears=False)
    dyes = shape.faces.layers.int.new("dye")
    for face in shape.faces:
        height = face.calc_center_median().z
        face[dyes] = next((DYES.index(dye) for low, high, dye in SOCK["stripes"] if low < height < high), 0)
    shape.normal_update()
    for vertex in shape.verts:
        cuff = 1 + 0.6 * max(0, 1 - abs(vertex.co.z - SOCK["top"]) / 0.03)
        vertex.co += Vector((vertex.normal.x, vertex.normal.y, 0)).normalized() * SOCK["thick"] * cuff
    finish(piece, shape)
    return piece


def finish(piece, shape):
    bmesh.ops.triangulate(shape, faces=[face for face in shape.faces if len(face.verts) > 4])
    shape.normal_update()
    shape.to_mesh(piece.data)
    shape.free()
    for polygon in piece.data.polygons:
        polygon.use_smooth = True


def settled(piece):
    shown = piece.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = shown.to_mesh()
    return [shown.matrix_world @ vertex.co for vertex in mesh.vertices]


def crosses_itself(piece):
    faces = [tuple(polygon.vertices) for polygon in piece.data.polygons]
    return len(crossing(settled(piece), faces))


for one in list(bpy.data.objects):
    bpy.data.objects.remove(one)
body, rig = make_body()
bones = rig.pose.bones
shorts, socks = make_shorts(body), make_socks(body)
socks.modifiers.new("follows", "ARMATURE").object = rig
rig.animation_data_clear()
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, SETTLED_AT


def pose_now():
    return {bone.name: (bone.rotation_quaternion.copy(), bone.location.copy()) for bone in bones}


def take_pose(pose, frames=()):
    for bone in bones:
        bone.rotation_quaternion, bone.location = pose[bone.name]
        for frame in frames:
            bone.keyframe_insert("rotation_quaternion", frame=frame)
            bone.keyframe_insert("location", frame=frame)
    bpy.context.view_layer.update()


def shortest(pose, start):
    return {name: (turned if turned.dot(start[name][0]) >= 0 else -turned, place) for name, (turned, place) in pose.items()}


def pressed_in_standing(body):
    scene.frame_set(POSED_AT)
    standing_places = settled(body)
    scene.frame_set(1)
    found = pressing(standing_places, [tuple(polygon.vertices) for polygon in body.data.polygons])
    print("MADE", len(found), "faces of the skin press on each other in standing and stop no cloth", flush=True)
    return found


def holding_the_cloth(body):
    pressed = pressed_in_standing(body)
    bare = body.copy()
    bare.data = body.data.copy()
    bare.name = "body without hands"
    scene.collection.objects.link(bare)
    below = {group.index for group in body.vertex_groups if group.name.startswith(BELOW_THE_ELBOW)}
    held = {vertex.index for vertex in body.data.vertices if sum(one.weight for one in vertex.groups if one.group in below) > 0.5}
    shape = bmesh.new()
    shape.from_mesh(bare.data)
    shape.faces.ensure_lookup_table()
    bmesh.ops.delete(shape, geom=[shape.faces[index] for index in pressed], context="FACES_ONLY")
    bmesh.ops.delete(shape, geom=[vertex for vertex in shape.verts if vertex.index in held], context="VERTS")
    shape.to_mesh(bare.data)
    shape.free()
    print("MADE the body that holds the cloth without", len(held), "points below the elbows", flush=True)
    return bare


for bone in bones:
    bone.rotation_mode = "QUATERNION"
unposed = pose_now()
stand(rig)
standing = pose_now()
take_pose(unposed)
for side, sign in (("l", 1), ("r", -1)):
    aim(rig, f"upperarm_{side}", f"lowerarm_{side}", Vector((sign * math.cos(math.radians(ARMS_UP)), 0, -math.sin(math.radians(ARMS_UP)))))
raised = pose_now()
shirt = make_shirt(body, shorts)
take_pose(raised, (1, HELD_UNTIL))
take_pose(shortest(standing, raised), (POSED_AT,))
scene.frame_set(1)
collides(holding_the_cloth(body))
shorts.modifiers.new("follows", "ARMATURE").object = rig
is_cloth(shorts, (1, SETTLED_AT), IN_MOTION)
is_cloth(shirt, (1, SETTLED_AT))
collides(shorts)
for frame in range(1, SETTLED_AT + 1):
    scene.frame_set(frame)
    if frame == 1 or frame % 10 == 0:
        through = len(BVHTree.FromPolygons(settled(shirt), [tuple(polygon.vertices) for polygon in shirt.data.polygons]).overlap(BVHTree.FromPolygons(settled(body), [tuple(polygon.vertices) for polygon in body.data.polygons])))
        heights = [place.z for place in settled(shirt)]
        if max(heights) < WORN_ABOVE:
            sys.exit(f"the shirt has come off at frame {frame}")
        print("MADE at frame", frame, f"from {min(heights):.2f} to {max(heights):.2f} m the shirt crosses itself", crosses_itself(shirt), "times and the body", through, "times", flush=True)


def described(piece, places):
    dyes = piece.data.attributes.get("dye")
    faces = [list(polygon.vertices) for polygon in piece.data.polygons]
    return {
        "places": [list(place) for place in places],
        "weights": [[[name, share] for name, share in held.items() if name in bones] for held in own_weights(piece)],
        "faces": faces,
        "dyes": [dyes.data[index].value for index in range(len(faces))] if dyes else [0] * len(faces),
    }


def smoothed_collar(piece, places):
    ribbed = piece.vertex_groups["ribbed"].index
    rib = {vertex.index for vertex in piece.data.vertices if any(held.group == ribbed for held in vertex.groups)}
    faces_on = {}
    for polygon in piece.data.polygons:
        for edge in polygon.edge_keys:
            faces_on[edge] = faces_on.get(edge, 0) + 1
    beside, rim = {index: [] for index in rib}, {index: [] for index in rib}
    for (one, other), count in faces_on.items():
        for own, near in ((one, other), (other, one)):
            if own in rib:
                (rim if count == 1 else beside)[own].append(near)
    places = [place.copy() for place in places]
    for _ in range(COLLAR_SMOOTHED):
        means = {index: sum((places[near] for near in rim[index] or beside[index]), Vector()) / len(rim[index] or beside[index]) for index in rib}
        for index, mean in means.items():
            places[index] = places[index].lerp(mean, 0.5)
    return places


def grouped(piece):
    names = {group.index: group.name for group in piece.vertex_groups if group.name in GROUPS}
    found = {name: [] for name in names.values()}
    for vertex in piece.data.vertices:
        for held in vertex.groups:
            if held.group in names:
                found[names[held.group]].append([vertex.index, held.weight])
    return found


def woven(piece, places, cut):
    return {**described(piece, places), "cut": [list(place) for place in cut], "groups": grouped(piece)}


hanging = smoothed_collar(shirt, settled(shirt))
result = {"dyes": DYES, "bones": {bone.name: list(bone.head) for bone in bones}, "pieces": {
    "skin": described(body, settled(body)), "socks": described(socks, settled(socks)), "shorts": woven(shorts, settled(shorts), [vertex.co for vertex in shorts.data.vertices]),
    "shirt": woven(shirt, hanging, [point.co for point in shirt.data.shape_keys.key_blocks["cut"].data]),
}}
with open(target, "w") as file:
    json.dump(result, file)
bpy.ops.wm.save_as_mainfile(filepath=target.replace(".json", ".blend"))
print("MADE", {name: (len(piece["places"]), len(piece["faces"])) for name, piece in result["pieces"].items()})
