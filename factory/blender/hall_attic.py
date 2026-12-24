import math

from mathutils import Matrix, Vector

from stone_kit import FINE_JOINT, FRONT, SIDE, STONE, add_box, lay_courses, part, sheet, sweep

FOOT, MOLD_TOP, WALL_TOP = 15.5, 16.28, 18.13
SHEET_FOOT, SHEET_TOP = 15.9, 18.15
PARAPET = (18.6, 19.57)
FRONT_SHEET, SIDE_SHEET = 11.2, 3.36
OPENING, INNER = 2.5, 2.26
HEAD = 17.85
STEP = 0.12
FRONT_WINDOWS = (4.18, 8.35, 12.5)
SIDE_WINDOWS = (6.25,)
SIDE_OUT, SIDE_STEP = 0.13, 3.38
SIDE_WALL = Matrix.Translation((SIDE_OUT, 0, 0)) @ SIDE
FOOT_MOLD = ((0.045, 15.5), (0.045, 16.19), (0.04, 16.2), (0.02, 16.215), (0.025, 16.24), (0.0, 16.28))
CORNICE = (
    (0.0, 18.1), (0.03, 18.11), (0.05, 18.15), (0.05, 18.17), (0.1, 18.2), (0.15, 18.23), (0.15, 18.25), (0.33, 18.27), (0.35, 18.31), (0.38, 18.32),
    (0.38, 18.49), (0.4, 18.495), (0.4, 18.54), (0.42, 18.55), (0.42, 18.6), (0.45, 18.62), (0.45, 18.67), (0.05, 18.76),
)
SOOTED = 10
SCROLL_ALONG = (3.98, 4.6)


def raise_attic(parts, runs, lengths):
    front, side = lengths
    stone = parts["stone"]
    walls = ((FRONT, 0.0, front, FRONT_WINDOWS), (SIDE, 0.0, SIDE_STEP, ()), (SIDE_WALL, SIDE_STEP, side, SIDE_WINDOWS))
    for matrix, start, end, windows in walls:
        holes = [(x - OPENING / 2, x + OPENING / 2, FOOT, HEAD) for x in windows]
        lay_wall(stone, matrix, (start, end, holes))
        for x in windows:
            line_opening(stone, matrix, x)
        edges = [start, *(edge for hole in holes for edge in hole[:2]), end]
        for a, b in zip(edges[::2], edges[1::2]):
            sweep(stone, FOOT_MOLD, ((matrix @ Matrix.Translation((a, 0, 0)), b - a),))
        add_box(stone, (start + corner_gap(matrix, start), 0.0, PARAPET[0]), (end, 0.45, PARAPET[1]), matrix, parapet_skin(matrix, end))
        add_box(stone, (start + 0.02, 0.02, WALL_TOP - 0.05), (end, 0.6, PARAPET[0] + 0.02), matrix)
    step = Matrix.Translation((SIDE_OUT, SIDE_STEP, 0))
    sweep(stone, CORNICE, ((FRONT, front), (SIDE, SIDE_STEP), (step @ FRONT, SIDE_OUT + 0.1), (step @ SIDE, side - SIDE_STEP)), soot)
    add_scroll(stone)


def corner_gap(matrix, start):
    if start > 0:
        return 0.0
    return 0.004 if matrix is SIDE else 0.003


def parapet_skin(matrix, end):
    if matrix is SIDE_WALL:
        return STONE
    is_front = matrix is FRONT
    skin = sheet("parapetFront" if is_front else "parapetSide", is_front)
    return part(skin, (0.0, end / (FRONT_SHEET if is_front else SIDE_SHEET)) if not is_front else (0.0, 1.0), (-0.5, 1.0) if not is_front else (0.0, 1.0))


def soot(matrix, index, along, end):
    if index < SOOTED:
        return None
    is_front = matrix.determinant() < 0
    left, bottom, right, top = sheet("beltFront" if is_front else "beltSide", is_front)
    share = (along * 0.4) % 2
    share = share if share <= 1 else 2 - share
    return left + (right - left) * (0.3 + 0.14 * share), bottom + (top - bottom) * (0.8 + 0.15 * end if index > SOOTED else 0.35)


def lay_wall(stone, matrix, reach):
    start, end, holes = reach
    edges = [start, *(edge for hole in holes for edge in hole[:2]), end]
    is_seen = matrix in (FRONT, SIDE)
    limit = FRONT_SHEET if matrix is FRONT else SIDE_SHEET
    skin = sheet("atticFront", True) if matrix is FRONT else sheet("atticSide")

    def photographed(a, b, low, high):
        if not is_seen or b > limit + 0.05:
            return STONE
        rise = SHEET_TOP - SHEET_FOOT
        return part(skin, (a / limit, min(1.0, b / limit)), (max(0.0, (low - SHEET_FOOT) / rise), (high - SHEET_FOOT) / rise))

    for a, b in zip(edges[::2], edges[1::2]):
        first = a + corner_gap(matrix, a)
        add_box(stone, (first, 0.0, MOLD_TOP - 0.02), (b, 0.4, HEAD), matrix, photographed(a, b, MOLD_TOP - 0.02, HEAD))
        add_box(stone, (first, 0.002, FOOT), (b, 0.4, MOLD_TOP - 0.02), matrix, STONE)
    pieces = [start, *(at for at in (2.6, 5.4, 7.1, 9.6, 11.2) if start < at < end), end] if matrix is FRONT else [start, end]
    for a, b in zip(pieces, pieces[1:]):
        add_box(stone, (a + corner_gap(matrix, a), 0.0, HEAD), (b, 0.4, WALL_TOP), matrix, photographed(a, b, HEAD, WALL_TOP))


def line_opening(stone, matrix, x):
    for side in (-1, 1):
        a, b = sorted((x + side * INNER / 2, x + side * OPENING / 2))
        for low, high in ((FOOT, 16.6), (16.6, HEAD)):
            add_box(stone, (a, STEP, low), (b, 0.5, high - 0.001), matrix, STONE)
    add_box(stone, (x - INNER / 2, STEP, HEAD - 0.12), (x + INNER / 2, 0.5, HEAD), matrix, STONE)


def attic_openings():
    inset = Matrix.Translation((0, STEP, 0))
    spots = [(FRONT, x) for x in FRONT_WINDOWS] + [(SIDE_WALL, x) for x in SIDE_WINDOWS]
    return [(matrix @ inset, (x - INNER / 2, x + INNER / 2, 15.62, HEAD - 0.12)) for matrix, x in spots]


def add_scroll(stone):
    from hall_order import add_tube, add_volute

    a, b = SCROLL_ALONG
    add_box(stone, (a, -0.16, 16.2), (b, 0.1, 17.85), SIDE_WALL, STONE)
    for out, height, radius in ((0.42, 16.42, 0.3), (0.27, 17.68, 0.15)):
        sides = 28
        hubs = [Vector((a + (b - a) * step, -out, height)) for step in (0, 0.12, 0.4, 0.46, 0.54, 0.6, 0.88, 1)]
        add_drum(stone, hubs, [radius * share for share in (1, 0.98, 0.8, 0.9, 0.9, 0.8, 0.98, 1)], sides)
        end = SIDE_WALL @ Matrix.Translation((a, -out, height)) @ Matrix.Rotation(-math.pi / 2, 4, "Z") @ Matrix.Scale(radius / 0.235, 4)
        add_volute(stone, end, 1)
    curve = [Vector(((a + b) / 2, -0.2 - 0.16 * (1 - step) ** 2, 16.6 + 1.0 * step)) for step in (0, 0.25, 0.5, 0.75, 1)]
    add_tube(stone, SIDE_WALL, curve, [0.1, 0.09, 0.08, 0.07, 0.07])


def add_drum(stone, hubs, radii, sides):
    from hall_order import settle

    before = set(stone.faces)
    rings = [[stone.verts.new(SIDE_WALL @ (hub + Vector((0, math.cos(math.tau * at / sides) * radius, math.sin(math.tau * at / sides) * radius)))) for at in range(sides)] for hub, radius in zip(hubs, radii)]
    for ring, following in zip(rings, rings[1:]):
        for at in range(sides):
            stone.faces.new((ring[at], ring[(at + 1) % sides], following[(at + 1) % sides], following[at]))
    stone.faces.new(rings[0])
    stone.faces.new(rings[-1])
    settle(stone, before)
