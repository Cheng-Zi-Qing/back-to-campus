import json
import math
import os
import sys

import bmesh
import bpy
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.targetservice import TargetService
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from evenMesh import even_out, weld_to_cut
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

BUILD = {"gender": 1.0, "age": 0.5, "muscle": 0.62, "weight": 0.5, "proportions": 0.6, "height": 0.55}
LENGTHS = {"measure-upperarm-length-incr": 0.58, "measure-lowerleg-height-decr": 0.5, "measure-neck-height-incr": 0.4}
FACE = {
    "mouth-lowerlip-middle-up": 0.45, "mouth-upperlip-middle-down": 0.3, "mouth-lowerlip-volume-decr": 0.5, "mouth-upperlip-volume-decr": 0.35, "mouth-trans-backward": 0.35,
    "head-rectangular": 0.3, "chin-prominent-incr": 0.35, "chin-width-incr": 0.25, "l-cheek-bones-incr": 0.35, "r-cheek-bones-incr": 0.35, "l-cheek-volume-decr": 0.3, "r-cheek-volume-decr": 0.3,
}
RIG = "game_engine"
JOINTS = {"upperarm": "shoulder", "lowerarm": "elbow", "hand": "hand", "thigh": "upper-leg", "calf": "knee", "foot": "ankle"}
AT_MOST_APART = 0.005
POSED_AT = 90
SETTLED_AT = 150
UNTANGLES = 60
STANCE = {"arm_out": 12, "arm_ahead": 2, "elbow": 16, "forearm_out": 5, "palm_back": 12, "hand_follows": 0.6, "foot_out": 7, "ankle_aside": 0.108}
CURLS = {"index": (14, 24, 12), "middle": (18, 28, 14), "ring": (22, 30, 16), "pinky": (24, 32, 18), "thumb": (0, 8, 10)}
GATHERS = {"index": 0.75, "middle": 0.0, "ring": 0.75, "pinky": 0.8, "thumb": 0.45}
SHIRT = {"seam_from": 1.12, "sleeve_seam": 0.25, "collar_from": 1.47, "hem": 0.785, "from_waist": 1.01, "rows": 7, "sleeve": 0.74, "chest": 1.29, "looser": 1.27, "gap": 0.028, "collar_gap": 0.008, "flare": 0.06, "rib": 0.017, "sleeve_wide": 1.78, "nape": 1.55, "breastbone": 1.482}
WOVEN = 0.0125
SLIVER = 0.0055
ARMHOLE = {"round": 0.11, "sleeve": 0.09, "smooths": 12}
SHORTS = {"crotch_lower": 0.075, "legs_apart": 0.02, "waist": 0.98, "hem": 0.512, "gap": 0.014, "leg_wide": 1.35, "leg_least": 0.122, "leg_outwards": 0.018, "clear_of_middle": 0.006}
SLEEVE_STRIPES = ((0.8, 0.86, "stripe"), (0.86, 0.9, "sock"), (0.9, 0.96, "stripe"))
SIDE_STRIPE = 0.03
SOCK = {"top": 0.285, "thick": 0.0035, "stripes": ((0.253, 0.265, "side"), (0.233, 0.245, "stripe")), "bottom": 0.03}
DYES = ("own", "stripe", "sock", "side", "rib")

target = sys.argv[sys.argv.index("--") + 1]


def make_body():
    macro = {**TargetService.get_default_macro_info_dict(), **BUILD}
    body = HumanService.create_human(mask_helpers=False, detailed_helpers=True, extra_vertex_groups=False, feet_on_ground=False, macro_detail_dict=macro)
    for name, value in {**LENGTHS, **FACE}.items():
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
        for finger, curls in CURLS.items():
            own = (head_of(rig, f"{finger}_02_{side}") - head_of(rig, f"{finger}_01_{side}")).normalized()
            flat = [(one - palm * one.dot(palm)).normalized() for one in (own, middle)]
            apart = math.atan2(flat[0].cross(flat[1]).dot(palm), flat[0].dot(flat[1]))
            turn(rig, f"{finger}_01_{side}", Quaternion(palm, apart * GATHERS[finger]))
            for joint, curl in enumerate(curls, 1):
                tail = rig.pose.bones[f"{finger}_0{joint}_{side}"]
                along = (tail.tail - tail.head).normalized()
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


def profile(points, bins=48):
    found = [0.0] * bins
    for x, y in points:
        slot = int((math.atan2(y, x) / math.tau + 1) * bins) % bins
        found[slot] = max(found[slot], math.hypot(x, y))
    for slot in range(bins):
        if found[slot] == 0:
            found[slot] = max(found[slot - 1], found[(slot + 1) % bins])
    return lambda x, y: (lambda place: found[int(place) % bins] * (1 - place % 1) + found[(int(place) + 1) % bins] * (place % 1))((math.atan2(y, x) / math.tau + 1) * bins - 0.5)


def face_outwards(shape):
    bmesh.ops.recalc_face_normals(shape, faces=list(shape.faces))
    centre = sum((vertex.co for vertex in shape.verts), Vector()) / len(shape.verts)
    outwards = sum(face.normal.dot((face.calc_center_median() - centre) * Vector((1, 1, 0))) * face.calc_area() for face in shape.faces)
    if outwards < 0:
        bmesh.ops.reverse_faces(shape, faces=list(shape.faces))


def neckline():
    return Vector((0, SHIRT["breastbone"] - SHIRT["nape"], 0.17)).normalized(), Vector((0, 0.02, SHIRT["nape"] * 0.62 + SHIRT["breastbone"] * 0.38))


def is_collar(place):
    lean, collar = neckline()
    return abs(place.x) < 0.19 and place.z > 1.42 and (place - collar).dot(lean) > -SHIRT["rib"] * 1.6


def crossing(places, faces):
    tree = BVHTree.FromPolygons(places, faces)
    return [(one, other) for one, other in tree.overlap(tree) if one < other and not set(faces[one]) & set(faces[other]) and places[faces[one][0]].z < SHIRT["collar_from"]]


def ramp(value, low, high):
    share = min(1, max(0, (value - low) / (high - low)))
    return share * share * (3 - 2 * share)


def lower_armholes(shape, arms, chest):
    def outside(place, sign):
        start, way, long = arms[sign]
        along = max(0.0, (place - start).dot(way))
        flat = Vector((place.x, place.y))
        trunk = flat.length - chest(flat.x, flat.y) * SHIRT["looser"]
        sleeve = (place - start - way * along).length - ARMHOLE["sleeve"]
        near = max(ARMHOLE["round"] - abs(trunk - sleeve), 0) / ARMHOLE["round"]
        return min(trunk, sleeve) - near * near * ARMHOLE["round"] / 4

    moved = set()
    for vertex in shape.verts:
        sign = 1 if vertex.co.x > 0 else -1
        start, way, long = arms[sign]
        from_axis = vertex.co - start - way * (vertex.co - start).dot(way)
        share = ramp(abs(vertex.co.x), 0.09, 0.14) * ramp(-from_axis.z, 0, 0.04) * ramp(vertex.co.z, 1.08, 1.16) * (1 - ramp((vertex.co - start).dot(way) / (long * SHIRT["sleeve"]), 0.7, 0.95))
        if share == 0:
            continue
        place = vertex.co.copy()
        for _ in range(12):
            deep = outside(place, sign)
            if deep >= -0.0005:
                break
            slope = Vector([(outside(place + step, sign) - outside(place - step, sign)) / 0.002 for step in (Vector((0.001, 0, 0)), Vector((0, 0.001, 0)), Vector((0, 0, 0.001)))])
            if slope.length < 1e-3:
                break
            place -= slope * (deep / slope.length_squared) * 0.7
        if (place - vertex.co).length > 1e-4:
            vertex.co = vertex.co.lerp(place, share)
            moved.add(vertex)
    for _ in range(ARMHOLE["smooths"]):
        means = {vertex: sum((edge.other_vert(vertex).co for edge in vertex.link_edges), Vector()) / len(vertex.link_edges) for vertex in moved if vertex.link_edges}
        for vertex, mean in means.items():
            vertex.co = vertex.co.lerp(mean, 0.5)
    print("MADE armholes: moved", len(moved), "points")


def untangle(shape, close):
    shape.verts.index_update()
    wide = [vertex.co.copy() for vertex in shape.verts]
    beside = [[edge.other_vert(vertex).index for edge in vertex.link_edges] for vertex in shape.verts]
    faces = [tuple(vertex.index for vertex in face.verts) for face in shape.faces]
    shares = [1.0] * len(wide)
    for _ in range(UNTANGLES):
        places = [near.lerp(far, share) for near, far, share in zip(close, wide, shares)]
        pairs = crossing([place for place in places], faces)
        if not pairs:
            break
        tight = {corner for pair in pairs for face in pair for corner in faces[face]}
        for _ in range(3):
            tight |= {other for corner in tight for other in beside[corner]}
        for corner in tight:
            shares[corner] *= 0.85
        for _ in range(4):
            shares = [min(share, 0.5 * share + 0.5 * sum(shares[other] for other in beside[index]) / len(beside[index])) if beside[index] else share for index, share in enumerate(shares)]
    else:
        sys.exit(f"the shirt still crosses itself {len(pairs)} times as cut, at " + "; ".join(sorted({" ".join(f"{value:.2f}" for value in places[faces[one][0]]) for one, _ in pairs})))
    for vertex, place in zip(shape.verts, places):
        vertex.co = place


def make_shirt(body, rig):
    bones = {bone.name: bone.head_local.copy() for bone in rig.data.bones}
    piece, shape = piece_of(body, "shirt", {"pelvis", "spine_01", "spine_02", "spine_03", "clavicle", "upperarm", "thigh", "neck_01", "lowerarm"})
    cut(shape, (0, 0, SHIRT["from_waist"]), (0, 0, -1), faces=[face for face in shape.faces if abs(face.calc_center_median().x) < 0.3])
    rim = [edge for edge in shape.edges if edge.is_boundary and all(abs(vertex.co.z - SHIRT["from_waist"]) < 1e-4 and abs(vertex.co.x) < 0.3 for vertex in edge.verts)]
    for _ in range(SHIRT["rows"]):
        grown = bmesh.ops.extrude_edge_only(shape, edges=rim)["geom"]
        for vertex in (one for one in grown if isinstance(one, bmesh.types.BMVert)):
            vertex.co.z -= (SHIRT["from_waist"] - SHIRT["hem"]) / SHIRT["rows"]
        rim = [one for one in grown if isinstance(one, bmesh.types.BMEdge)]
    face_outwards(shape)
    lean, collar = neckline()
    cut(shape, collar, lean, faces=[face for face in shape.faces if abs(face.calc_center_median().x) < 0.19 and face.calc_center_median().z > 1.42])
    arms = {}
    for side in ("l", "r"):
        start, end = bones[f"upperarm_{side}"], bones[f"lowerarm_{side}"]
        way = (end - start).normalized()
        arms[1 if start.x > 0 else -1] = (start, way, (end - start).length)
        reach = (end - start).length * SHIRT["sleeve"]
        outer = [face for face in shape.faces if face.calc_center_median().x * start.x > 0 and abs(face.calc_center_median().x) > 0.2]
        cut(shape, start + way * reach, way, faces=outer)
    bmesh.ops.subdivide_edges(shape, edges=list(shape.edges), cuts=1, use_grid_fill=True, smooth=0.6)
    by_neck = lambda place, reach: abs(place.x) < 0.19 and place.z > 1.42 and (place - collar).dot(lean) > -reach
    chest = profile([(vertex.co.x, vertex.co.y) for vertex in shape.verts if abs(vertex.co.z - SHIRT["chest"]) < 0.02 and abs(vertex.co.x) < 0.2])
    shape.normal_update()
    close = [vertex.co + vertex.normal * SHIRT["collar_gap"] for vertex in shape.verts]
    for vertex in shape.verts:
        start, way, long = arms[1 if vertex.co.x > 0 else -1]
        along = (vertex.co - start).dot(way)
        on_arm = min(1, max(0, (along / (long * SHIRT["sleeve"]) - 0.12) / 0.3)) if abs(vertex.co.x) > 0.17 else 0
        middle = start + way * along
        sleeve = middle + (vertex.co - middle) * SHIRT["sleeve_wide"]
        flat = Vector((vertex.co.x, vertex.co.y))
        eased = min(1, max(0, (SHIRT["chest"] + 0.04 - vertex.co.z) / 0.12))
        wide = flat.length + max(SHIRT["collar_gap"], SHIRT["gap"] * min(1, max(0, (1.5 - vertex.co.z) / 0.06)))
        flare = 1 + SHIRT["flare"] * min(1, max(0, (SHIRT["chest"] - vertex.co.z) / (SHIRT["chest"] - SHIRT["hem"])))
        wide = max(wide, chest(flat.x, flat.y) * SHIRT["looser"] * eased * flare)
        flat = flat.normalized() * wide
        trunk = Vector((flat.x, flat.y, vertex.co.z + 0.006))
        on_shoulder = min(1, max(0, (vertex.co.z - 1.4) / 0.06))
        trunk = trunk.lerp(vertex.co + vertex.normal * SHIRT["collar_gap"], on_shoulder)
        vertex.co = trunk.lerp(sleeve, on_arm)
    lower_armholes(shape, arms, chest)
    untangle(shape, close)
    even_out(shape, WOVEN)
    finish(piece, shape)

    def stripes(shape):
        for sign, (start, way, long) in arms.items():
            for share in sorted({edge for low, high, _ in SLEEVE_STRIPES for edge in (low, high)}):
                at = start + way * long * SHIRT["sleeve"] * share
                cut(shape, at, way, clears=False, faces=[face for face in shape.faces if face.calc_center_median().x * sign > 0.2])
                weld_to_cut(shape, at, way, SLIVER)
            seam = Vector((SHIRT["sleeve_seam"] * sign, 0, 0))
            cut(shape, seam, (1, 0, 0), clears=False, faces=[face for face in shape.faces if face.calc_center_median().x * sign > 0.2 and face.calc_center_median().z > SHIRT["seam_from"]])
        cut(shape, collar - lean * SHIRT["rib"], lean, clears=False, faces=[face for face in shape.faces if by_neck(face.calc_center_median(), 0.05)])
        weld_to_cut(shape, collar - lean * SHIRT["rib"], lean, SLIVER)
        dyes = shape.faces.layers.int.new("dye")
        for face in shape.faces:
            middle = face.calc_center_median()
            start, way, long = arms[1 if middle.x > 0 else -1]
            along = (middle - start).dot(way) / (long * SHIRT["sleeve"])
            if abs(middle.x) > SHIRT["sleeve_seam"]:
                face[dyes] = next((DYES.index(dye) for low, high, dye in SLEEVE_STRIPES if low < along < high), 0)
            if by_neck(middle, SHIRT["rib"]):
                face[dyes] = DYES.index("rib")

    return piece, stripes


def make_shorts(body, rig):
    bones = {bone.name: bone.head_local.copy() for bone in rig.data.bones}
    piece, shape = piece_of(body, "shorts", {"pelvis", "spine_01", "spine_02", "thigh", "calf"})
    cut(shape, (0, 0, SHORTS["waist"]), (0, 0, 1))
    cut(shape, (0, 0, SHORTS["hem"]), (0, 0, -1))
    crotch = [vertex for vertex in shape.verts if abs(vertex.co.x) < 0.09 and vertex.co.z > 0.72]
    for _ in range(30):
        bmesh.ops.smooth_vert(shape, verts=crotch, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.subdivide_edges(shape, edges=list(shape.edges), cuts=1, use_grid_fill=True, smooth=0.6)
    low = min(vertex.co.z for vertex in shape.verts if abs(vertex.co.x) < 0.01)
    legs = {}
    for side in ("l", "r"):
        start, end = bones[f"thigh_{side}"], bones[f"calf_{side}"]
        legs[1 if start.x > 0 else -1] = (start, (end - start).normalized())
    for vertex in shape.verts:
        sign = 1 if vertex.co.x > 0 else -1
        start, way = legs[sign]
        middle = start + way * ((vertex.co.z - start.z) / way.z)
        on_leg = min(1, max(0, (low + 0.09 - vertex.co.z) / 0.14))
        off = vertex.co - middle
        off.z = 0
        leg = middle + off.normalized() * max(off.length * SHORTS["leg_wide"], SHORTS["leg_least"]) + Vector((sign * SHORTS["leg_outwards"], 0, 0))
        leg.z = vertex.co.z
        if abs(vertex.co.x) > SHORTS["clear_of_middle"]:
            leg.x = sign * max(SHORTS["clear_of_middle"], abs(leg.x))
        else:
            leg.x = vertex.co.x
        flat = Vector((vertex.co.x, vertex.co.y))
        gap = SHORTS["gap"] + 0.016 * min(1, max(0, (SHORTS["waist"] - vertex.co.z) / 0.1))
        flat = flat.normalized() * (flat.length + gap)
        trunk = Vector((flat.x, flat.y, vertex.co.z))
        vertex.co = trunk.lerp(leg, on_leg)
    for vertex in shape.verts:
        near = 1 - ramp(abs(vertex.co.x), 0.012, 0.115)
        level = ramp(vertex.co.z, SHORTS["hem"], low) * (1 - ramp(vertex.co.z, low + 0.02, low + 0.17))
        vertex.co.z -= SHORTS["crotch_lower"] * near * level
        opens = SHORTS["legs_apart"] * ramp(low - SHORTS["crotch_lower"] - vertex.co.z, 0, 0.09)
        if vertex.co.z < low and abs(vertex.co.x) < 0.012 + opens and not vertex.is_boundary or vertex.co.z < low - SHORTS["crotch_lower"]:
            vertex.co.x = math.copysign(max(abs(vertex.co.x), 0.004 + opens), vertex.co.x)
    even_out(shape, WOVEN * 1.2)
    finish(piece, shape)

    def stripes(shape):
        for edge in (-SIDE_STRIPE, SIDE_STRIPE):
            cut(shape, (0, edge, 0), (0, 1, 0), clears=False, faces=[face for face in shape.faces if abs(face.calc_center_median().x) > 0.12])
            weld_to_cut(shape, (0, edge, 0), (0, 1, 0), SLIVER)
        dyes = shape.faces.layers.int.new("dye")
        for face in shape.faces:
            middle = face.calc_center_median()
            start, way = legs[1 if middle.x > 0 else -1]
            axis = start + way * ((middle.z - start.z) / way.z)
            face[dyes] = DYES.index("side") if abs(middle.y) < SIDE_STRIPE and abs(middle.x) > max(0.1, abs(axis.x)) else 0

    return piece, stripes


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


def pin(piece, chosen):
    group = piece.vertex_groups.new(name="pinned")
    for vertex in piece.data.vertices:
        share = chosen(vertex.co)
        if share > 0:
            group.add([vertex.index], share, "REPLACE")


def hang(piece, rig, stiff, folds_on_itself=False):
    follows = piece.modifiers.new("follows", "ARMATURE")
    follows.object = rig
    cloth = piece.modifiers.new("cloth", "CLOTH")
    settings = cloth.settings
    settings.quality = 10
    settings.mass = 0.35
    settings.tension_stiffness = settings.compression_stiffness = 40
    settings.shear_stiffness = 8
    settings.bending_stiffness = stiff
    settings.air_damping = 2.5
    settings.vertex_group_mass = "pinned"
    cloth.collision_settings.distance_min = 0.004
    cloth.collision_settings.collision_quality = 5
    cloth.collision_settings.use_self_collision = folds_on_itself
    cloth.collision_settings.self_distance_min = 0.004
    cloth.point_cache.frame_start = 1
    cloth.point_cache.frame_end = SETTLED_AT


def collides(one, thick):
    one.modifiers.new("collides", "COLLISION")
    one.collision.thickness_outer = thick
    one.collision.cloth_friction = 4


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
(shirt, shirt_stripes), (shorts, shorts_stripes), socks = make_shirt(body, rig), make_shorts(body, rig), make_socks(body)
socks.modifiers.new("follows", "ARMATURE").object = rig
rig.animation_data_clear()
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, SETTLED_AT
scene.frame_set(1)
for bone in bones:
    bone.rotation_mode = "QUATERNION"
    bone.keyframe_insert("rotation_quaternion", frame=1)
    bone.keyframe_insert("location", frame=1)
scene.frame_set(POSED_AT)
stand(rig)
for bone in bones:
    bone.keyframe_insert("rotation_quaternion", frame=POSED_AT)
    bone.keyframe_insert("location", frame=POSED_AT)
pin(shorts, lambda place: 1.0 if place.z > SHORTS["waist"] - 0.03 else 0)
pin(shirt, lambda place: 1.0 if is_collar(place) else 0)
collides(body, 0.004)
hang(shorts, rig, 6)
collides(shorts, 0.004)
hang(shirt, rig, 4, folds_on_itself=True)
for frame in range(1, SETTLED_AT + 1):
    scene.frame_set(frame)
    if frame == 1 or frame % 10 == 0:
        print("MADE at frame", frame, "the shirt crosses itself", crosses_itself(shirt), "times", flush=True)


def described(piece, places):
    dyes = piece.data.attributes.get("dye")
    faces = [list(polygon.vertices) for polygon in piece.data.polygons]
    return {
        "places": [list(place) for place in places],
        "weights": [[[name, share] for name, share in held.items() if name in bones] for held in own_weights(piece)],
        "faces": faces,
        "dyes": [dyes.data[index].value for index in range(len(faces))] if dyes else [0] * len(faces),
    }


def striped(piece, stripes):
    places = settled(piece)
    shape = bmesh.new()
    shape.from_mesh(piece.data)
    hangs = shape.verts.layers.float_vector.new("hangs")
    for vertex, place in zip(shape.verts, places):
        vertex[hangs] = place
    stripes(shape)
    shape.verts.ensure_lookup_table()
    hung = [vertex[hangs].copy() for vertex in shape.verts]
    cut_piece = piece.copy()
    cut_piece.data = piece.data.copy()
    shape.to_mesh(cut_piece.data)
    shape.free()
    return {**described(cut_piece, hung), "woven": described(piece, places)}


result = {"dyes": DYES, "bones": {bone.name: list(bone.head) for bone in bones}, "pieces": {
    "skin": described(body, settled(body)), "socks": described(socks, settled(socks)), "shorts": striped(shorts, shorts_stripes), "shirt": striped(shirt, shirt_stripes),
}}
with open(target, "w") as file:
    json.dump(result, file)
bpy.ops.wm.save_as_mainfile(filepath=target.replace(".json", ".blend"))
print("MADE", {name: (len(piece["places"]), len(piece["faces"])) for name, piece in result["pieces"].items()})
