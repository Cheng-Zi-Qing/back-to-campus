"""Hard ground that is neither road nor walk: kept only where the aerial proves it, and made of plain concrete or asphalt instead of slabs."""
import math

import numpy as np
from ground_kinds import SMALLEST_PIECE, YARD_ASPHALT, YARD_CONCRETE, borders_of
from ground_plan import PER_METER, mask_field
from road_surfaces import SUNLIT_WARMTH
from scipy import ndimage

SLAB_LEVEL = 100
THINNEST_HALF = 1.25
LEAST_PROOF, STRIP_PROOF = 0.35, 0.6
LARGEST_GUESS = 1500
MOSTLY_GRASS = 0.4
YARD_NECK = 2
FEWEST_SEEN = 40
RIM_CELLS, BESIDE_CELLS = 3, 1.5
BARELY_CONCRETE = 140
BESIDE_METERS, LEAST_IN_YARD = 1.0, 0.35
CONCRETE_FROM = 67
CLEAR_OF_EDGE = 0.25


def disk(meters):
    reach = int(np.ceil(meters * PER_METER))
    y, x = np.ogrid[-reach:reach + 1, -reach:reach + 1]
    return x**2 + y**2 <= (meters * PER_METER) ** 2


def share_in(pieces, count, layer):
    sizes = np.bincount(pieces.ravel(), minlength=count + 1)
    return np.bincount(pieces.ravel(), weights=layer.ravel(), minlength=count + 1) / np.maximum(sizes, 1), sizes / PER_METER**2


def unproven_yards(yard, layers):
    """`layers`: `firm` (roads, walks, halls), `grass`, and `proof` (gray ground seen in the sun)."""
    is_thin = yard & ~ndimage.binary_opening(yard | layers["firm"], disk(THINNEST_HALF))
    dropped = np.zeros(yard.shape, bool)
    for part, least_proof in ((is_thin, STRIP_PROOF), (yard & ~is_thin, LEAST_PROOF)):
        pieces, count = ndimage.label(part)
        proof, sizes = share_in(pieces, count, layers["proof"])
        grass = borders_of(pieces, count, {"grass": layers["grass"] | dropped})["grass"]
        is_dropped = (grass >= MOSTLY_GRASS) & ((sizes < SMALLEST_PIECE) | ((proof < least_proof) & (sizes < LARGEST_GUESS)))
        is_dropped[0] = False
        dropped |= is_dropped[pieces]
    return dropped


def without_unproven(paved, yard, layers):
    dropped = unproven_yards(yard, layers)
    touched = ndimage.binary_dilation(dropped, iterations=3)
    return np.where(touched, np.minimum(paved, mask_field((paved > 0) & ~dropped)), paved)


def without_lone_scraps(paved, others):
    """Paving that touches no road, hall or shore and is too small to be a place of its own."""
    pieces, count = ndimage.label((paved > 0) | others)
    sizes = np.bincount(pieces.ravel(), minlength=count + 1)
    is_scrap = sizes < SMALLEST_PIECE * PER_METER**2
    is_scrap[0] = False
    return np.where(is_scrap[pieces] & ~others, np.minimum(paved, -CLEAR_OF_EDGE), paved)


def pale_yards(yard, light, seen):
    """One material for each yard: the middle lightness of what the sun shows of it."""
    cores, count = ndimage.label(ndimage.binary_opening(yard, disk(YARD_NECK)))
    loose, loose_count = ndimage.label(yard & (cores == 0))
    pieces = np.where(cores > 0, cores, np.where(loose > 0, loose + count, 0))
    total = count + loose_count
    shown = seen & yard
    sizes = np.bincount(pieces[shown], minlength=total + 1)
    order = np.argsort(pieces[shown], kind="stable")
    values, starts = light[shown][order], np.concatenate([[0], np.cumsum(sizes)])
    is_known = sizes >= FEWEST_SEEN
    is_pale = np.array([is_known[piece] and np.median(values[starts[piece]:starts[piece + 1]]) >= CONCRETE_FROM for piece in range(total + 1)])
    known = is_known[pieces] & yard
    if not known.any():
        return np.zeros(yard.shape, bool)
    nearest = ndimage.distance_transform_edt(~known, return_distances=False, return_indices=True)
    return is_pale[pieces][tuple(nearest)] & yard


def sunlit(colors, proof):
    red, green, blue = (colors[..., channel].astype("i2") for channel in range(3))
    return proof & (red - blue >= SUNLIT_WARMTH) & (red >= green)


def drives_like_their_yards(canvas, lines, guessed, layers):
    """A drive whose surface nobody mapped is the same pour as the yard it runs through."""
    def beside(line):
        found = [spots_beside(start, end, line["width"] / 2 + BESIDE_METERS) for start, end in zip(line["points"], line["points"][1:])]
        cells = [(canvas.row(z), canvas.column(x)) for spots in found for x, z in spots]
        return [cell for cell in cells if 0 <= cell[0] < canvas.shape[0] and 0 <= cell[1] < canvas.shape[1]]

    def surfaced(line):
        cells = beside(line)
        in_yard = [bool(layers["pale"][cell]) for cell in cells if layers["yard"][cell]]
        is_through_tar = len(in_yard) > LEAST_IN_YARD * len(cells) and 2 * sum(in_yard) < len(in_yard)
        return {**line, "surface": "asphalt"} if is_through_tar else line

    return [surfaced(line) if is_guessed and line["kind"] == "service" else line for line, is_guessed in zip(lines, guessed, strict=True)]


def spots_beside(start, end, away):
    long = math.dist(start, end)
    if long == 0:
        return []
    right = ((start[1] - end[1]) / long * away, (end[0] - start[0]) / long * away)
    shares = [(step + 0.5) / max(1, round(long)) for step in range(max(1, round(long)))]
    return [(start[0] + (end[0] - start[0]) * share + side * right[0], start[1] + (end[1] - start[1]) * share + side * right[1]) for share in shares for side in (-1, 1)]


def surface_levels(roads_encoded, layers):
    """The first channel of roads.png: on roads concrete against asphalt, elsewhere slabs in the middle and the two plain yards at the ends.

    A yard reaches a little under its neighbors, or the blend between two cells would draw a line of slabs around it."""
    levels = np.where(layers["road"], roads_encoded, np.clip(roads_encoded, SLAB_LEVEL, None))
    away, nearest = ndimage.distance_transform_edt(~layers["yard"], return_indices=True)
    is_rim = (away <= RIM_CELLS) & ~layers["slabs"] & ~layers["road"]
    is_pale = layers["pale"][tuple(nearest)]
    is_beside_tar = (away <= BESIDE_CELLS) & layers["road"] & ~is_pale
    eased = np.where(is_beside_tar & (levels > BARELY_CONCRETE), BARELY_CONCRETE, levels)
    return np.where(is_rim, np.where(is_pale, YARD_CONCRETE, YARD_ASPHALT), eased).astype("u1")
