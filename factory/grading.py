"""Ground that the scan shows wrongly, such as a building pit: set to a level or a slope the school file gives."""
import numpy as np
from rasters import fill_gaps
from scipy import ndimage

DECK_SPILL = 2
TALLEST_BANK = 1.0
SEEN_AROUND = 6
SPILL_DEPTH = 4
TALLEST_SPILL = 1.5


def with_planting(paved, planted):
    return np.minimum(paved, -planted)


def slope_at(x, z, low, high):
    (x0, z0, start), (x1, z1, end) = low, high
    share = ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2)
    return start + (end - start) * np.clip(share, 0, 1)


def grade_terrain(site, ground, grades):
    graded = ground.copy()
    for grade in grades:
        rows, columns = np.nonzero(site.raster([grade["ring"]]))
        x, z = columns + site.west + 0.5, rows + site.north + 0.5
        graded[rows, columns] = grade["height"] if "height" in grade else slope_at(x, z, grade["from"], grade["to"])
    return graded


def without_deck_tops(ground, ramps):
    cleared = ground.copy()
    for inside in ramps:
        rows, columns = (slice(max(0, line.min() - SEEN_AROUND), line.max() + SEEN_AROUND + 1) for line in np.nonzero(inside))
        here = inside[rows, columns]
        spilled = ndimage.binary_dilation(here, iterations=DECK_SPILL)
        height = cleared[rows, columns]
        nearest = ndimage.distance_transform_edt(spilled, return_distances=False, return_indices=True)
        is_deck = spilled & (here | (height > height[tuple(nearest)] + TALLEST_BANK))
        cleared[rows, columns] = np.where(is_deck, fill_gaps(np.where(is_deck, np.nan, height)), height)
    return cleared


def without_wall_spill(ground, built):
    spilled = ndimage.binary_dilation(built, iterations=DECK_SPILL)
    away, nearest = ndimage.distance_transform_edt(spilled, return_indices=True)
    outside = ground[tuple(nearest)]
    return np.where((away > 0) & (away <= SPILL_DEPTH) & (ground > outside + TALLEST_SPILL), outside, ground)


def without_seat_heaps(ground, stands):
    level = ground.copy()
    for stand in stands:
        around = ndimage.binary_dilation(stand, iterations=SEEN_AROUND) & ~stand
        level[stand] = np.minimum(level[stand], ground[around].max())
    return level
