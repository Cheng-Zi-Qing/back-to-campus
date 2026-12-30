import math

import bpy
import numpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

STUFF = {"quality": 10, "mass": 0.35, "stretch": 40, "compress": 40, "shear": 8, "bending_damped": 0.5, "bending": 4, "air": 2.5, "apart": 0.004, "edging_stiff": 60, "ribbed_tighter": 0.1}
IN_MOTION = {**STUFF, "quality": 30, "bending": 15, "compress": 10}
FRICTION = 1
TWO_LAYERS_NEED = 0.016
FACES_THE_OTHER = -0.3
JUST_OFF = 1e-3
HALF_WRAPPED = 0.5


def wrapped_in(spots, places, faces):
    corners = numpy.array([[places[corner] for corner in face] for face in faces])
    turns = numpy.zeros(len(spots))
    for one, spot in enumerate(numpy.array(spots)):
        a, b, c = (corners[:, corner] - spot for corner in range(3))
        long_a, long_b, long_c = (numpy.linalg.norm(side, axis=1) for side in (a, b, c))
        solid = numpy.einsum("ij,ij->i", a, numpy.cross(b, c))
        flat = long_a * long_b * long_c + numpy.einsum("ij,ij->i", a, b) * long_c + numpy.einsum("ij,ij->i", b, c) * long_a + numpy.einsum("ij,ij->i", c, a) * long_b
        turns[one] = numpy.arctan2(solid, flat).sum() / (2 * math.pi)
    return turns


def buried(places, faces, middles, ways):
    turns = wrapped_in([middle + way * JUST_OFF for middle, way in zip(middles, ways)], places, faces)
    return {one for one, turn in enumerate(turns) if turn > HALF_WRAPPED}


def pressing(places, faces):
    tree = BVHTree.FromPolygons(places, faces)
    middles = [sum((Vector(places[corner]) for corner in face), Vector()) / len(face) for face in faces]
    ways = [(Vector(places[face[1]]) - Vector(places[face[0]])).cross(Vector(places[face[2]]) - Vector(places[face[0]])).normalized() for face in faces]
    near = ((one, other) for one, middle in enumerate(middles) for _, _, other, _ in tree.find_nearest_range(middle, TWO_LAYERS_NEED) if (middles[other] - middle).dot(ways[one]) > 0)
    return buried(places, faces, middles, ways) | {spot for one, other in (*tree.overlap(tree), *near) if ways[one].dot(ways[other]) < FACES_THE_OTHER for spot in (one, other)}


def is_cloth(piece, frames, stuff=STUFF):
    cloth = piece.modifiers.new("cloth", "CLOTH")
    settings, touching = cloth.settings, cloth.collision_settings
    settings.quality, settings.mass, settings.air_damping = stuff["quality"], stuff["mass"], stuff["air"]
    settings.tension_stiffness, settings.compression_stiffness = stuff["stretch"], stuff["compress"]
    settings.bending_damping = stuff["bending_damped"]
    settings.shear_stiffness, settings.bending_stiffness = stuff["shear"], stuff["bending"]
    if "pinned" in piece.vertex_groups:
        settings.vertex_group_mass = "pinned"
    if piece.data.shape_keys is not None:
        settings.rest_shape_key = piece.data.shape_keys.key_blocks["cut"]
    settings.vertex_group_bending, settings.bending_stiffness_max = "edging", stuff["edging_stiff"]
    settings.vertex_group_shrink, settings.shrink_max = "ribbed", stuff["ribbed_tighter"]
    touching.distance_min = touching.self_distance_min = stuff["apart"]
    touching.collision_quality = 5
    touching.use_self_collision = True
    cloth.point_cache.frame_start, cloth.point_cache.frame_end = frames


def collides(piece, thick=STUFF["apart"]):
    piece.modifiers.new("collides", "COLLISION")
    piece.collision.thickness_outer = thick
    piece.collision.cloth_friction = FRICTION


def is_cut_as(piece, cut):
    piece.shape_key_add(name="put on")
    key = piece.shape_key_add(name="cut")
    key.value = 0
    for point, place in zip(key.data, cut):
        point.co = place


def with_groups(piece, groups):
    for name, shares in groups.items():
        group = piece.vertex_groups.get(name) or piece.vertex_groups.new(name=name)
        for index, share in shares:
            group.add([index], share, "REPLACE")


def meets_only(piece, colliders):
    met = bpy.data.collections.new(f"{piece.name} meets")
    for one in colliders:
        met.objects.link(one)
    piece.modifiers["cloth"].collision_settings.collection = met
