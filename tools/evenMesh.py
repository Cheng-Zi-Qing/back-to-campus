import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TOO_LONG = 1.35
TOO_SHORT = 0.72
ROUNDS = 8


def can_close(edge):
    one, other = edge.verts
    if one.is_boundary and other.is_boundary and not edge.is_boundary:
        return False
    beside = [{link.other_vert(end) for link in end.link_edges} for end in (one, other)]
    return len(beside[0] & beside[1]) == len(edge.link_faces)


def weld(shape, edges, onto=lambda one, other: None):
    into, busy = {}, set()
    for edge in edges:
        one, other = edge.verts
        if one in busy or other in busy or not can_close(edge):
            continue
        kept = onto(one, other)
        if kept is None:
            kept = one if one.is_boundary else other
            if one.is_boundary == other.is_boundary:
                kept.co = (one.co + other.co) / 2
        into[other if kept is one else one] = kept
        for end in (one, other):
            busy.add(end)
            busy.update(link.other_vert(end) for link in end.link_edges)
    bmesh.ops.weld_verts(shape, targetmap=into)
    return len(into)


def three_cornered(shape):
    bmesh.ops.triangulate(shape, faces=[face for face in shape.faces if len(face.verts) > 3])


def relax(shape, surface):
    places = {}
    for vertex in shape.verts:
        if vertex.is_boundary or not vertex.link_edges:
            continue
        mean = sum((link.other_vert(vertex).co for link in vertex.link_edges), Vector()) / len(vertex.link_edges)
        way = mean - vertex.co
        spot = surface.find_nearest(vertex.co + way - vertex.normal * way.dot(vertex.normal))[0]
        places[vertex] = spot or vertex.co
    for vertex, place in places.items():
        vertex.co = place


def even_out(shape, long):
    three_cornered(shape)
    surface = BVHTree.FromBMesh(shape)
    for _ in range(ROUNDS):
        bmesh.ops.subdivide_edges(shape, edges=[edge for edge in shape.edges if edge.calc_length() > long * TOO_LONG], cuts=1)
        three_cornered(shape)
        for _ in range(4):
            if weld(shape, sorted((edge for edge in shape.edges if edge.calc_length() < long * TOO_SHORT), key=lambda edge: edge.calc_length())) == 0:
                break
        bmesh.ops.beautify_fill(shape, faces=list(shape.faces), edges=[edge for edge in shape.edges if len(edge.link_faces) == 2], method="ANGLE")
        shape.normal_update()
        for _ in range(2):
            relax(shape, surface)
            shape.normal_update()
    bmesh.ops.delete(shape, geom=[vertex for vertex in shape.verts if not vertex.link_faces], context="VERTS")


def weld_to_cut(shape, at, way, near):
    at, way = Vector(at), Vector(way).normalized()
    on_cut = lambda vertex: abs((vertex.co - at).dot(way)) < 1e-5
    weld(shape, [edge for edge in shape.edges if edge.calc_length() < near and on_cut(edge.verts[0]) != on_cut(edge.verts[1])], onto=lambda one, other: one if on_cut(one) else other)
    three_cornered(shape)
