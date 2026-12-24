import math

import bmesh
from mathutils import Matrix, Vector

from coffers import COFFER_DEPTH, COFFER_HALVES, COFFER_STEP, coffer_centers, coffer_quads
from hall_attic import raise_attic
from stone_kit import COLUMN_PHOTO, FINE_JOINT, FRONT, NO_STONE, SIDE, STONE, add_box, lay_courses, layers, part, rng, sheet, sweep

BELT_TOP = 5.749
PIER_FOOT, PIER_TOP, SOFFIT = 6.3, 13.65, 13.887
CORNICE_TOP = 15.6
PIER, SIDE_PIER = 2.6, 3.38
MARGIN = 0.26
PANEL_DEPTH = 0.025
RECESS = 0.92
BAND = RECESS + 0.09
BAND_WIDTH = 0.15
WINDOW = 2.26
BAY_TOP = 13.5
STRIP_COURSE = 0.395
UPPER_WINDOWS = ((6.66, 9.24), (10.83, 13.3))
SPANDREL = (9.65, 10.44)
SILL_HEIGHT = 0.21
COLUMN_DEPTH = 0.58
STEP_OUT = 0.13
PORTICO_OUT, PORTICO_START = STEP_OUT + RECESS, 3.68
PORTICO = Matrix.Translation((PORTICO_OUT, 0, 0)) @ SIDE
SIDE_COLUMNS, SIDE_WINDOWS = (4.22, 8.28), (6.25,)
COLUMN_RADIUS = (0.44, 0.388)
COLUMN_SIDES = 64
COLUMN_BOTTOM, SHAFT_TOP = 6.42, 13.28
BELT = ((0.0, 5.174), (0.035, 5.176), (0.035, 5.205), (0.06, 5.21), (0.075, 5.24), (0.095, 5.31), (0.095, 5.33), (0.2, 5.336), (0.2, 5.749), (0.0, 5.752))
BELT_FASCIA = 7
PIER_BASE = ((0.12, 5.75), (0.12, 5.944), (0.09, 5.946), (0.09, 6.185), (0.1, 6.19), (0.118, 6.21), (0.122, 6.24), (0.115, 6.27), (0.09, 6.287), (0.06, 6.292), (0.055, 6.315), (0.03, 6.33), (0.012, 6.36), (0.0, 6.4))
PIER_CAP = ((0.0, 13.62), (0.03, 13.625), (0.03, 13.665), (0.035, 13.67), (0.045, 13.71), (0.075, 13.75), (0.1, 13.79), (0.105, 13.8), (0.105, 13.88), (0.0, 13.886))
ENTABLATURE = (
    (0.0, 13.887), (0.0, 14.073), (0.03, 14.076), (0.03, 14.315), (0.045, 14.32), (0.05, 14.345), (0.09, 14.39), (0.12, 14.41), (0.12, 14.45), (0.02, 14.46), (0.02, 14.74),
    (0.04, 14.745), (0.05, 14.79), (0.1, 14.85), (0.15, 14.89), (0.16, 14.94), (0.19, 14.97), (0.32, 15.05), (0.335, 15.19), (0.37, 15.21), (0.37, 15.48), (0.385, 15.49), (0.4, 15.53), (0.43, 15.57), (0.43, 15.61), (0.0, 15.66),
)
SOOTED = 20
JOINTLESS = (2.0, 3.1)
CROWN = ((0.0, 13.5), (0.03, 13.52), (0.03, 13.6), (0.05, 13.62), (0.1, 13.68), (0.12, 13.72), (0.12, 13.78), (0.2, 13.8), (0.2, 13.89))
COLUMN_BASE = (
    (0.56, 5.965), (0.605, 5.975), (0.628, 6.01), (0.632, 6.06), (0.622, 6.1), (0.595, 6.14), (0.555, 6.165), (0.54, 6.17), (0.535, 6.185), (0.51, 6.2), (0.505, 6.22),
    (0.525, 6.235), (0.545, 6.255), (0.553, 6.29), (0.545, 6.33), (0.525, 6.352), (0.5, 6.36), (0.495, 6.385), (0.47, 6.4), (0.45, 6.45), (0.44, 6.52),
)
CAPITAL_BELL = (
    (0.388, 13.27), (0.41, 13.275), (0.425, 13.295), (0.425, 13.315), (0.41, 13.335), (0.412, 13.338), (0.432, 13.35), (0.436, 13.362), (0.432, 13.374), (0.41, 13.385), (0.43, 13.4), (0.48, 13.47), (0.49, 13.53), (0.46, 13.56), (0.44, 13.57), (0.44, 13.79),
)
VOLUTE_SPREAD, VOLUTE_HEIGHT, VOLUTE_FRONT = 0.45, 13.51, 0.5
VOLUTE_RADIUS = 0.235
VOLUTE_TURNS = 2.7
ABACUS_HALF = 0.565
ABACUS_HOLLOW = 0.075
DISC_HEIGHT, DISC_RADIUS = 14.6, 0.19
COFFERED_BACK = 0.65
SOFFIT_CORE = SOFFIT + COFFER_STEP * len(COFFER_HALVES) + 0.005


def raise_order(parts, lengths, front_plan):
    front, side = lengths
    stone = parts["stone"]
    fronts = lay_runs(front, side)
    sweep(stone, BELT, fronts, belt_skin)
    sweep(stone, ENTABLATURE, fronts, entablature_skin)
    raise_pier(stone, side)
    openings = []
    for face, plan in ((FRONT, front_plan), (PORTICO, {"start": PORTICO_START, "end": side, "columns": SIDE_COLUMNS, "windows": SIDE_WINDOWS, "shaft": "columnSide"})):
        raise_colonnade(parts, face, plan)
        openings += [(face, (x - WINDOW / 2, x + WINDOW / 2, sill, head)) for x in plan["windows"] for sill, head in UPPER_WINDOWS]
    raise_attic(parts, fronts, lengths)
    return openings


def lay_runs(front, side):
    runs = [(FRONT, front), (SIDE, SIDE_PIER)]
    for out, start in ((STEP_OUT, SIDE_PIER), (PORTICO_OUT, PORTICO_START)):
        corner = Matrix.Translation((out, start, 0))
        runs += [(corner @ FRONT, out + 0.2), (corner @ SIDE, side - start)]
    return tuple(runs)


def raise_colonnade(parts, face, plan):
    stone = parts["stone"]
    start, end = plan["start"], plan["end"]
    add_box(stone, (start + 0.01, 0.01, BELT_TOP - 0.2), (end - 0.01, BAND + 0.2, BELT_TOP), face)
    add_box(stone, (start + 0.02, 0.02, SOFFIT_CORE), (end - 0.01, RECESS + 0.6, CORNICE_TOP - 0.02), face)
    add_box(stone, (start + 0.02, RECESS - 0.19, SOFFIT - 0.002), (end - 0.01, RECESS + 0.6, SOFFIT_CORE), face)
    sweep(stone, CROWN, ((face @ Matrix.Translation((start, RECESS, 0)), end - start),))
    bays = [(x - WINDOW / 2 - BAND_WIDTH, x + WINDOW / 2 + BAND_WIDTH, BELT_TOP - 0.05, BAY_TOP) for x in plan["windows"]]
    wall = {"start": start - 0.1, "end": end, "bottom": BELT_TOP, "top": SOFFIT, "course": STRIP_COURSE, "groove": FINE_JOINT / 3, "stones": (0.6, 1.3), "front": RECESS, "back": RECESS + 0.4}
    lay_courses(stone, face, wall, bays)
    for x in plan["windows"]:
        dress_bay(stone, face, x)
    for x in plan["columns"]:
        raise_column(stone, face, (x, plan["shaft"]))
    carve_soffit(stone, face, (start, end, plan["windows"]))


def folded(share):
    share %= 2
    return share if share <= 1 else 2 - share


def belt_skin(matrix, index, along, end):
    if index >= BELT_FASCIA:
        return on_sheet(matrix, "belt", along + 0.2, (0.03, 0.97)[end] if index == BELT_FASCIA else 0.9)
    return on_sheet(matrix, "belt", JOINTLESS[0] + (JOINTLESS[1] - JOINTLESS[0]) * folded(along / 3), 0.35 + 0.05 * end)


def entablature_skin(matrix, index, along, end):
    return on_sheet(matrix, "belt", along * 0.8 + 1.1, 0.55 + 0.25 * end) if index >= SOOTED else None


def on_sheet(matrix, name, distance, upward):
    is_front = matrix.determinant() < 0
    left, bottom, right, top = sheet(name + ("Front" if is_front else "Side"), is_front)
    return left + (right - left) * folded(distance / (7.1 if is_front else 3.8)), bottom + (top - bottom) * upward


def raise_pier(bm, side):
    for matrix, length, name in ((FRONT, PIER, "pierFront"), (SIDE, SIDE_PIER, "pierSide")):
        skin = sheet(name, matrix is FRONT)
        for a, b, face in ((0.0, MARGIN, 0.0), (MARGIN, length - MARGIN, PANEL_DEPTH), (length - MARGIN, length, 0.0)):
            start = (0.004 if matrix is SIDE else 0.003) if a == 0 else a
            add_box(bm, (start, face, PIER_FOOT), (b, 0.4, PIER_TOP), matrix, part(skin, (a / length, b / length), (0, 1)))
        add_box(bm, (0.01, 0.01, BELT_TOP - 0.1), (length, 0.4, PIER_FOOT), matrix, STONE)
        add_box(bm, (0.01, 0.01, PIER_TOP), (length, 0.4, SOFFIT), matrix, STONE)
        sweep(bm, PIER_BASE, ((matrix, length),), plinth_skin)
        sweep(bm, PIER_CAP, ((matrix, length),))
    add_box(bm, (PIER - 0.3, 0.3, BELT_TOP), (PIER - 0.002, BAND + 0.2, SOFFIT), FRONT, STONE)
    add_box(bm, (SIDE_PIER, -STEP_OUT, BELT_TOP), (PORTICO_START + 0.1, 0.3, SOFFIT), SIDE, STONE)


def plinth_skin(matrix, index, along, end):
    if index not in (0, 2):
        return None
    is_front = matrix.determinant() < 0
    left, bottom, right, top = sheet("plinthFront" if is_front else "plinthSide", is_front)
    low, high = (0.02, 0.44) if index == 0 else (0.47, 0.98)
    return left + (right - left) * min(1.0, max(0.0, (along + 0.12) / (2.82 if is_front else 3.62))), bottom + (top - bottom) * (low + (high - low) * end)


def dress_bay(bm, face, x):
    half = WINDOW / 2
    outer = half + BAND_WIDTH
    (low_sill, low_head), (high_sill, high_head) = UPPER_WINDOWS
    deep = BAND + 0.3
    for side in (-1, 1):
        a, b = sorted((x + side * half, x + side * outer))
        for index, (low, high) in enumerate(((low_sill, 7.98), (7.98, low_head), (high_sill, 11.6), (11.6, 12.4), (12.4, high_head))):
            add_box(bm, (a, BAND, low + 0.001), (b, deep, high - 0.001), face, STONE)
        add_box(bm, (a, BAND, low_head), (b, deep, high_sill - SILL_HEIGHT), face, STONE)
    add_box(bm, (x - outer, BAND, high_head), (x + outer, deep, BAY_TOP + 0.05), face, STONE)
    add_box(bm, (x - half, BAND, low_head), (x + half, deep, SPANDREL[0]), face, STONE)
    for index in range(3):
        a, b = (x - half + WINDOW * (index + end) / 3 for end in (0, 1))
        add_box(bm, (a + 0.0005, BAND + 0.06, SPANDREL[0]), (b - 0.0005, deep, SPANDREL[1]), face, STONE)
    add_box(bm, (x - half, BAND, SPANDREL[1]), (x + half, deep, high_sill - SILL_HEIGHT), face, STONE)
    for sill in (low_sill, high_sill):
        for a, b in ((x - outer, x), (x, x + outer)):
            add_box(bm, (a + 0.0005, RECESS - 0.03, sill - SILL_HEIGHT), (b - 0.0005, deep, sill), face, STONE)
    for a, b in ((x - outer, x - 0.2), (x - 0.2, x + outer)):
        add_box(bm, (a + 0.0005, BAND - 0.02, BELT_TOP - 0.05), (b - 0.0005, deep, low_sill - SILL_HEIGHT), face, STONE)


def raise_column(bm, face, standing):
    x, shaft_name = standing
    add_box(bm, (x - 0.64, COLUMN_DEPTH - 0.64, BELT_TOP), (x + 0.64, RECESS + 0.1, 5.968), face, STONE)
    add_box(bm, (x - 0.72, RECESS - 0.025, BELT_TOP), (x + 0.72, RECESS + 0.1, 6.22), face, STONE)
    revolve(bm, face, (x, COLUMN_BASE, None))
    bottom, top = COLUMN_RADIUS
    steps = 30
    shaft = []
    for index in range(steps + 1):
        share = index / steps
        slender = max(0.0, (share - 0.33) / 0.67)
        shaft.append((bottom - (bottom - top) * slender**1.6, COLUMN_BOTTOM + (SHAFT_TOP - COLUMN_BOTTOM) * share))
    revolve(bm, face, (x, shaft, shaft_name))
    add_capital(bm, face, x)
    add_disc(bm, face, x)


def revolve(bm, matrix, turned):
    x, profile, skin = turned
    is_mirrored = matrix.determinant() < 0
    tones, photo = layers(bm)
    offset = rng.random()
    rings = []
    for radius, z in profile:
        rings.append([bm.verts.new(matrix @ Vector((x + radius * math.sin(turn), COLUMN_DEPTH - radius * math.cos(turn), z))) for turn in turns()])
    bottom, top = profile[0][1], profile[-1][1]
    for level, (lower, upper) in enumerate(zip(rings, rings[1:])):
        heights = [(profile[at][1] - bottom) / (top - bottom) for at in (level, level + 1)]
        for index, following in zip(range(COLUMN_SIDES), [*range(1, COLUMN_SIDES), 0]):
            corners = [(lower[following], index + 1, 0), (lower[index], index, 0), (upper[index], index, 1), (upper[following], index + 1, 1)]
            corners = corners if is_mirrored else corners[::-1]
            face = bm.faces.new([corner[0] for corner in corners])
            spots = [corner[1:] for corner in corners]
            face.normal_update()
            for loop, (step, end) in zip(face.loops, spots):
                loop[tones] = (0.5, offset, 0, 1)
                loop[photo].uv = NO_STONE if skin is None else wrap_shaft(skin, step / COLUMN_SIDES * math.tau, heights[end])


def turns():
    return [math.tau * index / COLUMN_SIDES for index in range(COLUMN_SIDES)]


def wrap_shaft(name, turn, height):
    is_front = name == "column"
    skin = sheet(name, is_front)
    low, high = COLUMN_PHOTO["height"]
    level = COLUMN_BOTTOM + (SHAFT_TOP - COLUMN_BOTTOM) * height
    toward = COLUMN_PHOTO["toward"][name]
    seen = -toward if is_front else toward - math.pi / 2
    away = (turn - seen + math.pi) % math.tau - math.pi
    share = folded((away / COLUMN_PHOTO["half"] + 1) / 2)
    upward = min(1.0, max(0.0, (level - low) / (high - low)))
    return skin[0] + (skin[2] - skin[0]) * share, skin[1] + (skin[3] - skin[1]) * upward


def add_disc(bm, face, x):
    before = set(bm.faces)
    place = face @ Matrix.Translation((x, -0.03, DISC_HEIGHT)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=DISC_RADIUS, radius2=DISC_RADIUS, depth=0.05, matrix=place)
    paint(bm, before, place)


def carve_soffit(bm, face, reach):
    start, end, windows = reach
    strip = {"start": start + 0.02, "end": end - 0.01, "front": 0.01, "back": COFFERED_BACK}
    place = face @ Matrix.Translation((0, 0, SOFFIT))
    turn = place.to_3x3()
    before = set(bm.faces)
    verts = {}
    for corners, normal in coffer_quads(strip, [(x, COFFER_DEPTH) for x in coffer_centers(strip, windows)]):
        verts |= {corner: bm.verts.new(place @ Vector(corner)) for corner in corners if corner not in verts}
        quad = [verts[corner] for corner in corners]
        made = bm.faces.new(quad)
        made.normal_update()
        if made.normal.dot(turn @ Vector(normal)) < 0:
            made.normal_flip()
    paint(bm, before, Matrix())


def add_capital(bm, wall, x):
    revolve(bm, wall, (x, CAPITAL_BELL, None))
    face = wall @ Matrix.Translation((x, COLUMN_DEPTH, 0))
    add_box(bm, (-VOLUTE_SPREAD, 0.07 - VOLUTE_FRONT, 13.58), (VOLUTE_SPREAD, 0.35, 13.79), face)
    for start, drop, thick in ((13.755, 0.045, 0.03), (13.615, 0.03, 0.026)):
        hubs = [Vector((VOLUTE_SPREAD * (index / 12 - 1), -VOLUTE_FRONT + 0.015, start - drop * math.sin(math.pi * index / 24))) for index in range(25)]
        add_tube(bm, face, hubs, [thick] * 25)
    for side in (-0.21, 0.0, 0.21):
        add_egg(bm, face, side)
    for side in (-0.315, -0.105, 0.105, 0.315):
        reach = echinus(side) - 0.02
        add_tube(bm, face, [Vector((side, reach - 0.012 * step, 13.575 - 0.16 * step)) for step in (0, 0.2, 0.7, 1)], [0.022, 0.014, 0.017, 0.003])
    for side in (-1, 1):
        for start, end, drop in ((0.27, 0.13, 0.1), (0.25, 0.2, 0.15)):
            hubs = [Vector((side * (start + (end - start) * step), -VOLUTE_FRONT - 0.005 + 0.02 * step, 13.6 - drop * step**1.4)) for step in (0, 0.25, 0.5, 0.75, 1)]
            add_tube(bm, face, hubs, [0.012, 0.03, 0.034, 0.022, 0.004])
        add_volute(bm, face @ Matrix.Translation((side * VOLUTE_SPREAD, -VOLUTE_FRONT, VOLUTE_HEIGHT)), side)
        add_bolster(bm, face @ Matrix.Translation((side * VOLUTE_SPREAD, 0, VOLUTE_HEIGHT)))
    for shrink, low, high in ((0.05, 13.775, 13.82), (0.02, 13.82, 13.84), (0.0, 13.84, 13.888)):
        add_abacus(bm, face, ABACUS_HALF - shrink, (low, high))


def echinus(side):
    return -math.sqrt(0.49**2 - side**2)


def add_egg(bm, face, side):
    ellipsoid(bm, face @ Matrix.Translation((side, echinus(side) - 0.01, 13.485)), (0.05, 0.045, 0.085))
    hubs = []
    for index in range(13):
        turn = math.pi * (index / 12)
        across = side + math.cos(turn) * 0.077
        hubs.append(Vector((across, echinus(across) - 0.022, 13.5 - math.sin(turn) * 0.115 + (0.07 if index in (0, 12) else 0))))
    add_tube(bm, face, hubs, [0.013] * 13)


def add_abacus(bm, matrix, half, levels):
    before = set(bm.faces)
    corner = 0.05
    front = [(-half + corner + (2 * half - 2 * corner) * step / 12, -half + ABACUS_HOLLOW * math.sin(math.pi * step / 12)) for step in range(13)]
    outline = [(-half, -half + corner), *front, (half, -half + corner), (half, 0.36), (-half, 0.36)]
    rings = [[bm.verts.new(matrix @ Vector((a, b, level))) for a, b in outline] for level in levels]
    bm.faces.new(rings[0])
    bm.faces.new(rings[1])
    for at in range(len(outline)):
        following = (at + 1) % len(outline)
        bm.faces.new((rings[0][at], rings[0][following], rings[1][following], rings[1][at]))
    settle(bm, before)


def settle(bm, before):
    bmesh.ops.recalc_face_normals(bm, faces=[face for face in bm.faces if face not in before])
    paint(bm, before, Matrix.Identity(4))


def add_tube(bm, matrix, hubs, thickness, sides=8):
    before = set(bm.faces)
    rings = []
    for index, (hub, thick) in enumerate(zip(hubs, thickness)):
        heading = (hubs[min(index + 1, len(hubs) - 1)] - hubs[max(index - 1, 0)]).normalized()
        outward = heading.cross(Vector((0, -1, 0))).normalized()
        rings.append([bm.verts.new(matrix @ (hub + outward * thick * math.cos(turn) + Vector((0, -1, 0)) * thick * math.sin(turn))) for turn in (math.tau * at / sides for at in range(sides))])
    for ring, following in zip(rings, rings[1:]):
        for at in range(sides):
            bm.faces.new((ring[at], ring[(at + 1) % sides], following[(at + 1) % sides], following[at]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    settle(bm, before)


def add_bolster(bm, matrix):
    before = set(bm.faces)
    rings = []
    for depth, share in ((-VOLUTE_FRONT, 0.98), (-0.44, 0.97), (-0.36, 0.86), (-0.22, 0.7), (-0.1, 0.62), (-0.08, 0.7), (-0.02, 0.7), (0.0, 0.62), (0.12, 0.7), (0.34, 0.95)):
        rings.append([bm.verts.new(matrix @ Vector((math.cos(turn) * VOLUTE_RADIUS * share, depth, math.sin(turn) * VOLUTE_RADIUS * share))) for turn in (math.tau * at / 36 for at in range(36))])
    for ring, following in zip(rings, rings[1:]):
        for at in range(36):
            bm.faces.new((ring[at], ring[(at + 1) % 36], following[(at + 1) % 36], following[at]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    settle(bm, before)


def add_volute(bm, matrix, side):
    before = set(bm.faces)
    disc = matrix @ Matrix.Rotation(math.pi / 2, 4, "X")
    bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=VOLUTE_RADIUS * 0.97, radius2=VOLUTE_RADIUS * 0.97, depth=0.03, matrix=disc)
    paint(bm, before, matrix)
    steps = 110
    hubs, thickness = [], []
    for index in range(steps + 1):
        share = index / steps
        radius = (VOLUTE_RADIUS - 0.02) * (1 - share) ** 1.1 + 0.035
        turn = math.pi / 2 - side * share * VOLUTE_TURNS * math.tau
        hubs.append(Vector((math.cos(turn) * radius, -0.018 - 0.03 * share, math.sin(turn) * radius)))
        thickness.append(0.036 * (1 - 0.6 * share))
    add_tube(bm, matrix, hubs, thickness)
    ellipsoid(bm, matrix @ Matrix.Translation((0, -0.045, 0)), (0.04, 0.03, 0.04))


def ellipsoid(bm, matrix, size):
    before = set(bm.faces)
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0, matrix=matrix @ Matrix.Diagonal((*size, 1.0)))
    paint(bm, before, matrix)


def paint(bm, before, matrix):
    tones, photo = layers(bm)
    faces = [face for face in bm.faces if face not in before]
    if matrix.determinant() < 0:
        bmesh.ops.reverse_faces(bm, faces=faces)
    offset = rng.random()
    for face in faces:
        for loop in face.loops:
            loop[tones] = (0.5, offset, 0, 1)
            loop[photo].uv = NO_STONE
