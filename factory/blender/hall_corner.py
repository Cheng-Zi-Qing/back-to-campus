import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True

from hall_attic import attic_openings
from hall_order import BAND, PORTICO, PORTICO_START, SIDE_PIER, STEP_OUT, raise_order
from stone_kit import COURSE, FINE_JOINT, FRONT, SIDE, STONE, add_box, course_edges, cut_span, free_spans, lay_courses, part, rng, sheet

FRONT_LENGTH = 14.0
SIDE_LENGTH = 9.2
BASE_TOP = 5.2
GRANITE_TOP = 0.433
GRANITE_STONE = 1.35
BED_GROOVE = 0.026
BLOCK_DEPTH = 0.42
POST = 0.085
POST_GAP = 0.012
POST_STONE = 1.3
JAMB_START = 0.07
JAMB_FACE = 0.006
JAMB_STONES = 3
BOUNCE_SCALE = 2.0
BURIED = 0.05
CONTACT_SHADE = 0.75
HALL_TURN = math.radians(95)
SUNS = {"day": ((-0.559, -0.621, 0.55), 6.2, (1, 0.86, 0.67)), "sunset": ((-0.969, -0.224, 0.105), 3.4, (1, 0.48, 0.24))}
BAKED = ("stone", "backing", "frame", "blind")
REVEAL = 0.5
WINDOWS = (4.38, 8.4, 12.42)
BASE_WINDOW = 2.2
BASE_ROWS = ((3.035, 5.2), (0.12, 1.736))
COLUMNS = (6.38, 10.41)
BASE_SHEET = 7.36
CLEAR_OF_BUSH = 0.86
RAISED = {(4.18, 15.62)}
CURTAINS = {(4.18, 15.62): (0.0, 0.9), (8.35, 15.62): (0.92, 0.55), (4.38, 6.66): (0.62, 0.0)}
COOLED = {(4.18, 15.62): (True,), (8.35, 15.62): (False,), (4.38, 10.83): (True,), (8.4, 10.83): (True, False)}
LOUVERED = {(4.38, 3.035)}
MULLION, CASING = 0.14, 0.11


def new_object(name, bm, material):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    item = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(item)
    mesh.materials.append(material)
    return item


def named_material(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    return material


def base_openings():
    return [(x - BASE_WINDOW / 2, x + BASE_WINDOW / 2, sill, head) for x in WINDOWS for sill, head in BASE_ROWS]


def base_walls():
    porch = [(x - BASE_WINDOW / 2, x + BASE_WINDOW / 2, sill, head) for x in (6.25,) for sill, head in BASE_ROWS]
    step = Matrix.Translation((STEP_OUT, 0, 0)) @ SIDE
    corner = Matrix.Translation((PORTICO.translation.x, PORTICO_START, 0))
    return ((FRONT, 0.0, FRONT_LENGTH, base_openings()), (SIDE, 0.0, SIDE_PIER, []), (step, SIDE_PIER, PORTICO_START + 0.05, []), (corner @ FRONT, 0.0, 1.0, []), (PORTICO, PORTICO_START, SIDE_LENGTH, porch))


def lay_base(bm):
    for matrix, start, length, holes in base_walls():
        is_corner = start == 0
        wall = {"start": start + (POST + POST_GAP if is_corner else 0.0), "end": length, "bottom": GRANITE_TOP, "top": BASE_TOP, "course": COURSE, "groove": BED_GROOVE, "stones": (0.5, 1.15), "front": 0.0, "back": BLOCK_DEPTH}
        if matrix is FRONT:
            lay_photographed(bm, wall, holes)
        else:
            lay_courses(bm, matrix, wall, holes)
        for a, b in free_spans(length, 0.0, GRANITE_TOP, holes):
            a = max(a, start)
            count = max(1, round((b - a) / GRANITE_STONE))
            for index in range(count):
                left, right = (a + (b - a) * (index + end) / count for end in (0, 1))
                first = left - 0.03 if left == 0 and matrix is SIDE else left + 0.002
                add_box(bm, (first, -0.03, -0.3), (right - 0.002, BLOCK_DEPTH, GRANITE_TOP - 0.006), matrix, sheet("granite", index % 2 == 1))
    count = round((BASE_TOP - GRANITE_TOP) / POST_STONE)
    height = (BASE_TOP - GRANITE_TOP) / count
    for index in range(count):
        bottom = GRANITE_TOP + index * height
        add_box(bm, (0, 0, bottom + FINE_JOINT / 2), (POST, POST, bottom + height - FINE_JOINT / 2), FRONT, STONE)


def lay_photographed(bm, wall, holes):
    edges = course_edges(wall["bottom"], wall["top"], wall["course"], holes)
    unseen = []
    for low, high in zip(edges, edges[1:]):
        for a, b in free_spans(BASE_SHEET, low, high, holes):
            first = max(a, wall["start"])
            if low < CLEAR_OF_BUSH:
                unseen.append((first, b, low, high))
                continue
            skin = part(sheet("baseFront", True), (first / BASE_SHEET, b / BASE_SHEET), tuple((level - GRANITE_TOP) / (BASE_TOP - GRANITE_TOP) for level in (low + 0.025, high - 0.022)))
            add_box(bm, (first, 0.0, low + BED_GROOVE / 2), (b, BLOCK_DEPTH, high - BED_GROOVE / 2), FRONT, skin)
    for a, b, low, high in unseen:
        for left, right in cut_span(a, b, 0.7, 0.5, 1.15):
            add_box(bm, (left, 0.0, low + BED_GROOVE / 2), (right - 0.001, BLOCK_DEPTH, high - BED_GROOVE / 2), FRONT, STONE)
    lay_courses(bm, FRONT, {**wall, "start": BASE_SHEET + 0.001}, holes)


def lay_backing(bm):
    for matrix, start, length, holes in base_walls():
        edges = sorted({0.0, BASE_TOP, *(level for hole in holes for level in hole[2:])})
        for low, high in zip(edges, edges[1:]):
            for a, b in free_spans(length, low, high, holes):
                a = max(a, start)
                add_box(bm, (a + 0.05 if a == 0 else a + 0.012, 0.05, low), (b - 0.012, BLOCK_DEPTH - 0.01, high), matrix)


def add_window(parts, matrix, hole, is_base):
    left, right, sill, head = hole
    middle = (left + right) / 2
    reveal = REVEAL if is_base else 0.26
    if is_base:
        add_box(parts["stone"], (left, 0.004, sill - 0.03), (right, reveal, sill + 0.012), matrix, STONE)
    if is_base:
        height = (head - sill) / JAMB_STONES
        for inner, outer in ((left - 0.05, left + JAMB_FACE), (right - JAMB_FACE, right + 0.05)):
            for index in range(JAMB_STONES):
                low, high = sill + index * height + FINE_JOINT / 4, sill + (index + 1) * height - FINE_JOINT / 4
                add_box(parts["stone"], (inner, JAMB_START, low), (outer, reveal, high), matrix, STONE)
    if is_base:
        add_box(parts["stone"], (left - 0.05, 0.02, head - 0.004), (right + 0.05, reveal + 0.1, head + 0.3), matrix, STONE)
    y = reveal - 0.11
    for a, b in ((left, left + CASING), (middle - MULLION, middle + MULLION), (right - CASING, right)):
        for inset, front in ((0.0, 0.06), (0.022, 0.03), (0.05, 0.0)):
            add_box(parts["frame"], (a + inset, y + front, sill), (b - inset, y + 0.13, head), matrix)
    for a, b, front in ((sill, sill + 0.08, 0.02), (head - 0.1, head, 0.03), (head - 0.05, head, 0.0)):
        add_box(parts["frame"], (left, y + front, a), (right, y + 0.13, b), matrix)
    half = (sill + head) / 2
    key = (round(middle, 2), sill) if matrix.determinant() < 0 else None
    for a, b, is_far in ((left + CASING, middle - MULLION, False), (middle + MULLION, right - CASING, True)):
        if key in LOUVERED and not is_far:
            add_louvers(parts, matrix, (a, b, sill + 0.08, head - 0.1, y + 0.08))
            continue
        is_cooled = is_far in COOLED.get(key, ())
        for low, high, depth in ((sill + 0.08, half + 0.03, 0.095), (half - 0.03, head - 0.1, 0.065)):
            for x0, x1, z0, z1 in ((a, a + 0.05, low, high), (b - 0.05, b, low, high), (a, b, low, low + 0.075), (a, b, high - 0.055, high)):
                add_box(parts["frame"], (x0, y + depth, z0), (x1, y + depth + 0.045, z1), matrix)
            is_upper = low > half - 0.1
            pane = "frame" if is_cooled and is_upper == (key in RAISED) else "glass"
            add_box(parts[pane], (a, y + depth + 0.02, low), (b, y + depth + 0.024, high), matrix)
        if is_cooled:
            add_cooler(parts, matrix, (b - 0.42, y + 0.1, half + 0.1 if key in RAISED else sill + 0.25))
        far_drop, near_drop = CURTAINS.get(key, (0.0, 0.0))
        drop = (far_drop if is_far else near_drop) * (head - sill)
        if drop:
            add_box(parts["blind"], (a, y + 0.19, head - drop), (b, y + 0.195, head), matrix)
    near, far = reveal + 0.03, reveal + 1.6
    for low, high in (
        ((left - 0.5, far, sill - 0.3), (right + 0.5, far + 0.05, head + 0.3)),
        ((left - 0.55, near, sill - 0.3), (left - 0.5, far, head + 0.3)),
        ((right + 0.5, near, sill - 0.3), (right + 0.55, far, head + 0.3)),
        ((left - 0.5, near, head + 0.25), (right + 0.5, far, head + 0.3)),
        ((left - 0.5, near, sill - 0.3), (right + 0.5, far, sill - 0.25)),
    ):
        add_box(parts["room"], low, high, matrix)


def add_cooler(parts, matrix, spot):
    x, back, low = spot
    left, right, high, front = x - 0.2, x + 0.2, low + 0.33, back - 0.36
    add_box(parts["unit"], (left, front + 0.012, low), (right, back, high), matrix)
    for a, b, z0, z1 in ((left, right, low, low + 0.03), (left, right, high - 0.03, high), (left, left + 0.03, low, high), (right - 0.03, right, low, high)):
        add_box(parts["unit"], (a, front, z0), (b, front + 0.03, z1), matrix)
    add_box(parts["grille"], (left + 0.03, front + 0.006, low + 0.03), (right - 0.03, front + 0.013, high - 0.03), matrix)
    for near, far in ((front + 0.05, front + 0.15), (front + 0.18, front + 0.28)):
        add_box(parts["grille"], (left - 0.006, near, low + 0.04), (left + 0.01, far, high - 0.04), matrix)


def add_louvers(parts, matrix, opening):
    left, right, low, high, y = opening
    count = round((high - low) / 0.075)
    for index in range(count):
        z = low + (high - low) * index / count
        add_box(parts["frame"], (left, y, z), (right, y + 0.05, z + 0.018), matrix)


def soften(item, width, segments):
    bevel = item.modifiers.new("bevel", "BEVEL")
    bevel.width, bevel.segments, bevel.limit_method, bevel.angle_limit = width, segments, "ANGLE", 0.6
    bevel.harden_normals = True
    bpy.context.view_layer.objects.active = item
    item.select_set(True)
    bpy.ops.object.shade_smooth()
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    item.select_set(False)


def project_metric_uvs(item):
    mesh = item.data
    layer = mesh.uv_layers["UVMap"]
    tone = mesh.color_attributes.get("tone")
    for polygon in mesh.polygons:
        nx, ny, nz = (abs(value) for value in polygon.normal)
        for index in polygon.loop_indices:
            x, y, z = mesh.vertices[mesh.loops[index].vertex_index].co
            shift = tone.data[index].color[1] * 7.3 if tone else 0
            u, v = (x, y) if nz > max(nx, ny) else ((y, z) if nx > ny else (x, z))
            layer.data[index].uv = (u + shift, v + shift * 1.7)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts = {name: bmesh.new() for name in ("stone", "backing", "frame", "glass", "blind", "room", "unit", "grille")}
    lay_base(parts["stone"])
    lay_backing(parts["backing"])
    for matrix, _, _, holes in base_walls():
        for hole in holes:
            add_window(parts, matrix, hole, True)
    plan = {"start": 2.6, "end": FRONT_LENGTH, "columns": COLUMNS, "windows": WINDOWS, "shaft": "column"}
    for face, hole in raise_order(parts, (FRONT_LENGTH, SIDE_LENGTH), plan):
        add_window(parts, face @ Matrix.Translation((0, BAND, 0)), hole, False)
    for face, hole in attic_openings():
        add_window(parts, face, hole, False)
    items = {name: new_object(name, bm, named_material(name)) for name, bm in parts.items()}
    soften(items["stone"], 0.002, 2)
    soften(items["frame"], 0.005, 1)
    for item in items.values():
        project_metric_uvs(item)
    return items


def bake_light(items):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.threads_mode, scene.render.threads = "FIXED", 9
    scene.cycles.samples, scene.cycles.device = 64, "CPU"
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.55, 0.8, 1)
    world.light_settings.distance = 2.2
    bpy.ops.mesh.primitive_plane_add(size=60)
    floor = bpy.context.object
    floor.data.materials.append(named_material("floor"))
    floor.active_material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.24, 0.24, 0.16, 1)
    for name in BAKED:
        items[name].active_material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.55, 0.5, 0.41, 1)
    items["glass"].hide_render = True
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    scene.collection.objects.link(sun)
    for name in BAKED:
        item = items[name]
        bpy.ops.object.select_all(action="DESELECT")
        item.select_set(True)
        bpy.context.view_layer.objects.active = item
        channels = {}
        corners = [list(polygon.loop_indices) for polygon in item.data.polygons]
        sun.hide_render = True
        channels["ao"] = bake_attribute(item, "ao", dict(type="AO"))
        sun.hide_render = False
        for time, (direction, energy, color) in SUNS.items():
            sun.rotation_mode = "QUATERNION"
            sun.rotation_quaternion = (Matrix.Rotation(HALL_TURN, 3, "Z") @ Vector(direction)).to_track_quat("Z", "Y")
            sun.data.energy, sun.data.color = energy, color
            channels[time] = bake_attribute(item, time, dict(type="DIFFUSE", pass_filter={"INDIRECT"}))
        lift_buried_corners(channels, corners)
        tone = item.data.color_attributes["tone"]
        for index, corner in enumerate(tone.data):
            bounce = [min(1.0, channels[time][index] / BOUNCE_SCALE) for time in SUNS]
            corner.color = (corner.color[0], channels["ao"][index], *bounce)
    for name in ("stone", "backing"):
        drop_hidden_faces(items[name])
    bpy.data.objects.remove(floor)
    bpy.data.objects.remove(sun)


def lift_buried_corners(channels, faces):
    for corners in faces:
        open_corners = [index for index in corners if channels["ao"][index] >= BURIED]
        if not open_corners or len(open_corners) == len(corners):
            continue
        for index in set(corners) - set(open_corners):
            for values in channels.values():
                values[index] = sum(values[corner] for corner in open_corners) / len(open_corners) * CONTACT_SHADE


def drop_hidden_faces(item):
    bm = bmesh.new()
    bm.from_mesh(item.data)
    layer = bm.loops.layers.float_color["tone"]
    hidden = [face for face in bm.faces if all(loop[layer][1] < 0.004 for loop in face.loops)]
    bmesh.ops.delete(bm, geom=hidden, context="FACES")
    bm.to_mesh(item.data)
    bm.free()


def bake_attribute(item, name, options):
    colors = item.data.color_attributes
    colors.new(name, "FLOAT_COLOR", "CORNER")
    colors.active_color = colors[name]
    bpy.ops.object.bake(target="VERTEX_COLORS", **options)
    values = [sum(corner.color[:3]) / 3 for corner in item.data.color_attributes[name].data]
    item.data.color_attributes.remove(item.data.color_attributes[name])
    return values


if __name__ == "__main__":
    output = Path(sys.argv[sys.argv.index("--") + 1])
    output.mkdir(parents=True, exist_ok=True)
    built = build()
    bake_light(built)
    for name, item in built.items():
        colors = item.data.color_attributes
        colors.active_color = colors["tone"]
        colors.render_color_index = colors.find("tone")
        levels = [corner.color[1:] for corner in colors["tone"].data]
        print(name, len(item.data.polygons), [round(sum(level[channel] for level in levels) / len(levels), 3) for channel in range(3)])
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "hall_corner.blend"))
    bpy.ops.export_scene.gltf(filepath=str(output / "hall_corner.glb"), export_format="GLB", export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False)
