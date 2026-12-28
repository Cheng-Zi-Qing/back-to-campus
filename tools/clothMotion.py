import array
import json
import os
import sys

import bpy

folder = sys.argv[sys.argv.index("--") + 1]
read = lambda name: json.load(open(os.path.join(folder, f"{name}.json")))
clip = read("clip")
LAST = clip["leadIn"] + clip["frames"] * clip["loops"]
WAIST_FROM = 0.93
PINCHED = {
    "shirt": lambda x, y, z: False,
    "shorts": lambda x, y, z: z > WAIST_FROM,
}
CLOTH = {"shorts": {"mass": 0.35, "bending": 6, "quality": 12}, "shirt": {"mass": 0.35, "bending": 5, "quality": 12}}
APART = 0.003
TORN_ABOVE = 1.8

for one in list(bpy.data.objects):
    bpy.data.objects.remove(one)
scene = bpy.context.scene
scene.render.fps = round(clip["perSecond"])
scene.frame_start, scene.frame_end = 0, LAST


def moving(name):
    own = {**read(name), "name": name}
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(own["places"], [], own["faces"])
    piece = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(piece)
    cache = piece.modifiers.new("walks", "MESH_CACHE")
    cache.cache_format = "PC2"
    cache.filepath = os.path.join(folder, f"{name}.pc2")
    cache.frame_start = 0
    return piece, own


def collides(piece, apart):
    piece.modifiers.new("collides", "COLLISION")
    piece.collision.thickness_outer = apart
    piece.collision.cloth_friction = 2


def pinched(own):
    return [index for index, place in enumerate(own["places"]) if PINCHED[own["name"]](*place)]


def hangs(piece, pinned):
    group = piece.vertex_groups.new(name="pinned")
    group.add(pinned, 1.0, "REPLACE")
    cloth = piece.modifiers.new("cloth", "CLOTH")
    kind, own = CLOTH[piece.name], cloth.settings
    own.quality, own.mass, own.bending_stiffness = kind["quality"], kind["mass"], kind["bending"]
    own.tension_stiffness, own.compression_stiffness, own.shear_stiffness = 40, 40, 8
    own.air_damping = 2
    own.vertex_group_mass = "pinned"
    cloth.collision_settings.distance_min = APART
    cloth.collision_settings.collision_quality = 5
    cloth.collision_settings.use_self_collision = piece.name == "shirt"
    cloth.collision_settings.self_distance_min = 0.004
    cloth.point_cache.frame_start, cloth.point_cache.frame_end = 0, LAST


skin, _ = moving("skin")
collides(skin, 0.006)
shorts, own = moving("shorts")
hangs(shorts, pinched(own))
collides(shorts, 0.009)
shirt, own = moving("shirt")
hangs(shirt, own["knit"] + pinched(own))

kept = {name: array.array("f") for name in ("shorts", "shirt")}
first = LAST - clip["frames"] - 20
for frame in range(0, LAST + 1):
    scene.frame_set(frame)
    top = max(vertex.co.z for vertex in shirt.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices)
    if top > TORN_ABOVE:
        sys.exit(f"the cloth was torn away at frame {frame}")
    if frame % 20 == 0:
        print("MADE frame", frame, flush=True)
    if frame < first:
        continue
    graph = bpy.context.evaluated_depsgraph_get()
    for piece in (shorts, shirt):
        mesh = piece.evaluated_get(graph).to_mesh()
        flat = array.array("f", [0.0]) * (len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", flat)
        kept[piece.name].extend(flat)
for name, flat in kept.items():
    with open(os.path.join(folder, f"{name}.swung"), "wb") as file:
        flat.tofile(file)
print("MADE", {name: len(flat) for name, flat in kept.items()}, "from frame", first)
