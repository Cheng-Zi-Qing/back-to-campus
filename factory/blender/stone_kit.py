import json
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

COURSE = 0.433
BAKE_CELL = 0.22
HEAD_JOINT = 0.001
FINE_JOINT = 0.005
RECENT_STONES = 14
NO_STONE = (-1.0, -1.0)
STONE = "stone"
PHOTO = json.loads((Path(__file__).parent / "photo_stones.json").read_text())
PHOTO_STONES = PHOTO["stones"]
COLUMN_PHOTO = PHOTO["column"]

FRONT = Matrix.Diagonal((-1.0, 1.0, 1.0, 1.0))
SIDE = Matrix(((0, -1, 0, 0), (1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))

rng = random.Random(1847)
recent_stones = []


def sheet(name, flipped=False):
    left, top, right, bottom = PHOTO["sheets"][name]
    return (right, 1 - bottom, left, 1 - top) if flipped else (left, 1 - bottom, right, 1 - top)


def part(box, across, upward):
    left, bottom, right, top = box
    return (left + (right - left) * across[0], bottom + (top - bottom) * upward[0], left + (right - left) * across[1], bottom + (top - bottom) * upward[1])


def layers(bm):
    colors, uvs = bm.loops.layers.float_color, bm.loops.layers.uv
    for name in ("UVMap", "Photo"):
        if uvs.get(name) is None:
            uvs.new(name)
    if colors.get("tone") is None:
        colors.new("tone")
    return bm.loops.layers.float_color["tone"], bm.loops.layers.uv["Photo"]


def photographed_stone(length):
    fresh = [index for index in range(len(PHOTO_STONES)) if index not in recent_stones]
    long_enough = [index for index in fresh if PHOTO_STONES[index]["length"] >= length]
    chosen = rng.choice(sorted(long_enough, key=lambda index: PHOTO_STONES[index]["length"])[:12]) if long_enough else max(fresh, key=lambda index: PHOTO_STONES[index]["length"])
    recent_stones.append(chosen)
    del recent_stones[:-RECENT_STONES]
    left, top, right, bottom = PHOTO_STONES[chosen]["box"]
    share = min(1.0, length / PHOTO_STONES[chosen]["length"])
    start = left + (right - left) * rng.uniform(0, 1 - share)
    return start, 1 - bottom, start + (right - left) * share, 1 - top


def photograph(face, to_unit, box, layer):
    corners = [[value + 0.5 for value in to_unit @ loop.vert.co] for loop in face.loops]
    is_end = max(corner[0] for corner in corners) - min(corner[0] for corner in corners) < 1e-4
    for loop, (x, y, z) in zip(face.loops, corners):
        across = y if is_end else x
        loop[layer].uv = NO_STONE if box is None else (box[0] + (box[2] - box[0]) * across, box[1] + (box[3] - box[1]) * z)


def gridded_cube(bm, size):
    counts = [max(1, round(length / BAKE_CELL)) for length in size]
    verts = {}

    def vert_at(spot):
        if spot not in verts:
            verts[spot] = bm.verts.new([at / count - 0.5 for at, count in zip(spot, counts)])
        return verts[spot]

    for axis in range(3):
        across, along = (axis + 1) % 3, (axis + 2) % 3
        for level in (0, counts[axis]):
            for u in range(counts[across]):
                for v in range(counts[along]):
                    corners = []
                    for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        spot = [0, 0, 0]
                        spot[axis], spot[across], spot[along] = level, u + du, v + dv
                        corners.append(vert_at(tuple(spot)))
                    bm.faces.new(corners if level else corners[::-1])
    return list(verts.values())


def add_box(bm, low, high, matrix, skin=None):
    tones, photo = layers(bm)
    size = [b - a for a, b in zip(low, high)]
    center = [(a + b) / 2 for a, b in zip(low, high)]
    made = gridded_cube(bm, size)
    place = matrix @ Matrix.Translation(center) @ Matrix.Diagonal((*size, 1.0))
    bmesh.ops.transform(bm, matrix=place, verts=made)
    faces = {face for vert in made for face in vert.link_faces}
    if matrix.determinant() < 0:
        bmesh.ops.reverse_faces(bm, faces=list(faces))
    box = photographed_stone(size[0]) if skin == STONE else skin
    to_unit = place.inverted()
    tone, offset = rng.random(), rng.random()
    for face in faces:
        for loop in face.loops:
            loop[tones] = (tone, offset, 0.0, 1.0)
        photograph(face, to_unit, box, photo)


def free_spans(length, bottom, top, holes):
    spans = [(0.0, length)]
    for left, right, sill, head in holes:
        if top <= sill + 1e-4 or bottom >= head - 1e-4:
            continue
        spans = [piece for a, b in spans for piece in ((a, min(b, left)), (max(a, right), b)) if piece[1] - piece[0] > 0.02]
    return spans


def cut_span(start, end, shift, low, high):
    cuts = [start]
    at = start + shift
    while at < end - low * 0.6:
        if at - cuts[-1] > low * 0.45:
            cuts.append(at)
        at += rng.uniform(low, high)
    return list(zip(cuts, cuts[1:] + [end]))


def course_edges(bottom, top, height, holes):
    count = round((top - bottom) / height)
    edges = {round(bottom + (top - bottom) * index / count, 4) for index in range(count + 1)}
    for _, _, sill, head in holes:
        for level in (sill, head):
            if bottom < level < top:
                nearest = min(edges, key=lambda edge: abs(edge - level))
                if abs(nearest - level) < height * 0.4 and nearest not in (bottom, top):
                    edges.discard(nearest)
                edges.add(round(level, 4))
    return sorted(edges)


def lay_courses(bm, matrix, wall, holes):
    edges = course_edges(wall["bottom"], wall["top"], wall["course"], holes)
    groove = wall["groove"]
    for low, high in zip(edges, edges[1:]):
        for a, b in free_spans(wall["end"], low, high, holes):
            a = max(a, wall["start"])
            if b - a < 0.05:
                continue
            for left, right in cut_span(a, b, rng.uniform(0.45, 1.0) * wall["stones"][1], *wall["stones"]):
                front = wall["front"] + rng.uniform(0, 0.0003)
                add_box(bm, (left + HEAD_JOINT / 2, front, low + groove / 2), (right - HEAD_JOINT / 2, wall["back"], high - groove / 2), matrix, STONE)


def sweep(bm, profile, runs, skin_at=None):
    tones, photo = layers(bm)
    for matrix, length in runs:
        pieces = max(1, round(length / 0.35))
        tone, offset = rng.random(), rng.random()
        stations = [length * index / pieces for index in range(pieces + 1)]
        rows = [[bm.verts.new(matrix @ Vector((-out if x == 0 else x, -out, z))) for out, z in profile] for x in stations]
        for left, right, row, following in zip(stations, stations[1:], rows, rows[1:]):
            for index in range(len(profile) - 1):
                corners = [(row[index], left, 0), (following[index], right, 0), (following[index + 1], right, 1), (row[index + 1], left, 1)]
                corners = corners[::-1] if matrix.determinant() < 0 else corners
                face = bm.faces.new([corner[0] for corner in corners])
                for loop, (_, along, end) in zip(face.loops, corners):
                    loop[tones] = (tone, offset, 0, 1)
                    loop[photo].uv = (skin_at(matrix, index, along, end) if skin_at else None) or NO_STONE
        cap = bm.faces.new(rows[-1][::-1] if matrix.determinant() < 0 else rows[-1])
        for loop in cap.loops:
            loop[tones] = (tone, offset, 0, 1)
            loop[photo].uv = NO_STONE
