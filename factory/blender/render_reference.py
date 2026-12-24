import math
import sys
from pathlib import Path

import bpy

scan_folder, sky_path, output, stone_name, tile_meters, target, samples, device_kind = sys.argv[sys.argv.index("--") + 1:]
TILE = float(tile_meters)
TARGET = [((int(target[i:i + 2], 16) / 255) + 0.055) / 1.055 for i in (0, 2, 4)]
TARGET = [value ** 2.4 for value in TARGET]


def image_node(nodes, path, is_data):
    node = nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(path))
    if is_data:
        node.image.colorspace_settings.name = "Non-Color"
    return node


def average(image):
    small = image.copy()
    small.scale(8, 8)
    pixels = list(small.pixels)
    return [sum(pixels[channel::4]) / 64 for channel in range(3)]


def scanned(material, name, tile, target_color):
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes["Principled BSDF"]
    uv, mapping = nodes.new("ShaderNodeUVMap"), nodes.new("ShaderNodeMapping")
    uv.uv_map = "UVMap"
    mapping.inputs["Scale"].default_value = (1 / tile, 1 / tile, 1)
    links.new(uv.outputs[0], mapping.inputs[0])
    folder = Path(scan_folder)
    color, rough, normal = (image_node(nodes, folder / f"{name}_{kind}.jpg", kind != "color") for kind in ("color", "rough", "normal"))
    for node in (color, rough, normal):
        links.new(mapping.outputs[0], node.inputs[0])
    mean = [((value + 0.055) / 1.055) ** 2.4 for value in average(color.image)]
    gain = nodes.new("ShaderNodeMix")
    gain.data_type, gain.blend_type = "RGBA", "MULTIPLY"
    gain.inputs[0].default_value = 1
    gain.inputs[7].default_value = (*[want / have for want, have in zip(target_color, mean)], 1)
    gain.clamp_result = False
    links.new(color.outputs[0], gain.inputs[6])
    links.new(rough.outputs[0], shader.inputs["Roughness"])
    bump = nodes.new("ShaderNodeNormalMap")
    bump.uv_map = "UVMap"
    links.new(normal.outputs[0], bump.inputs[1])
    links.new(bump.outputs[0], shader.inputs["Normal"])
    links.new(gain.outputs[2], shader.inputs["Base Color"])
    return gain, shader


def add_wear(material, gain, shader):
    nodes, links = material.node_tree.nodes, material.node_tree.links
    tone = nodes.new("ShaderNodeVertexColor")
    tone.layer_name = "tone"
    split = nodes.new("ShaderNodeSeparateColor")
    links.new(tone.outputs[0], split.inputs[0])
    ramp = nodes.new("ShaderNodeMapRange")
    ramp.inputs[3].default_value, ramp.inputs[4].default_value = 0.8, 1.12
    links.new(split.outputs[0], ramp.inputs[0])
    varied = nodes.new("ShaderNodeVectorMath")
    varied.operation = "SCALE"
    links.new(gain.outputs[2], varied.inputs[0])
    links.new(ramp.outputs[0], varied.inputs["Scale"])
    links.new(varied.outputs[0], shader.inputs["Base Color"])


for area in (sky_path,):
    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    sky = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
    sky.image = bpy.data.images.load(area)
    world.node_tree.links.new(sky.outputs[0], world.node_tree.nodes["Background"].inputs[0])
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.5

for name in ("stone", "backing"):
    material = bpy.data.materials[name]
    gain, shader = scanned(material, stone_name, TILE, TARGET if name == "stone" else [value * 0.5 for value in TARGET])
    if name == "stone":
        add_wear(material, gain, shader)
for name, color, rough in (("frame", (0.42, 0.4, 0.3, 1), 0.45), ("blind", (0.55, 0.53, 0.46, 1), 0.7), ("room", (0.02, 0.022, 0.025, 1), 0.9)):
    shader = bpy.data.materials[name].node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value, shader.inputs["Roughness"].default_value = color, rough
glass = bpy.data.materials["glass"].node_tree
clear, mirror, fresnel, mix = (glass.nodes.new(kind) for kind in ("ShaderNodeBsdfTransparent", "ShaderNodeBsdfGlossy", "ShaderNodeFresnel", "ShaderNodeMixShader"))
clear.inputs[0].default_value = (0.62, 0.68, 0.66, 1)
mirror.inputs["Roughness"].default_value = 0.01
for source, sink in ((fresnel.outputs[0], mix.inputs[0]), (clear.outputs[0], mix.inputs[1]), (mirror.outputs[0], mix.inputs[2]), (mix.outputs[0], glass.nodes["Material Output"].inputs[0])):
    glass.links.new(source, sink)

ground = bpy.data.materials.new("ground")
ground.use_nodes = True
bpy.ops.mesh.primitive_plane_add(size=60, location=(4, 0, 0))
plane = bpy.context.object
plane.data.materials.append(ground)
for loop in plane.data.uv_layers[0].data:
    loop.uv = (loop.uv[0] * 60, loop.uv[1] * 60)
scanned(ground, "brushed_concrete", 2.5, (0.36, 0.33, 0.28))

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy, sun.data.angle, sun.data.color = 4.5, 0.009, (1, 0.93, 0.82)
sun.rotation_euler = (math.radians(52), 0, math.radians(38))
camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
camera.location = (-3.4, -6.2, 1.7)
camera.rotation_euler = (math.radians(98), 0, math.radians(-38))
camera.data.angle = math.radians(66)
for item in (sun, camera):
    bpy.context.collection.objects.link(item)
scene = bpy.context.scene
scene.camera = camera
scene.render.engine = "CYCLES"
if device_kind == "GPU":
    preferences = bpy.context.preferences.addons["cycles"].preferences
    preferences.compute_device_type = "METAL"
    preferences.get_devices()
    for device in preferences.devices:
        device.use = device.type == "METAL"
scene.cycles.device = device_kind
scene.render.threads_mode, scene.render.threads = "FIXED", 9
scene.cycles.samples, scene.cycles.use_denoising = int(samples), True
scene.render.resolution_x, scene.render.resolution_y = (1200, 900) if device_kind == "GPU" else (1000, 750)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.filepath = output
bpy.ops.render.render(write_still=True)
