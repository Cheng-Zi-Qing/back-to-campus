import numpy as np
from scipy import ndimage

from rasters import fill_gaps

SEE_THROUGH_SPREAD = 1.5
SMALL_FOOTPRINT = 400
CHIMNEY = 2.0
TALLEST_TREE = 28
MOST_OVERHUNG_SHARE = 0.2
GENTLEST_PITCH = 0.5
CLEAR_SPREAD = 1.0
CLEAR_SHARE = 0.8


def is_clear_roof(top, lowest, inside):
    core = ndimage.binary_erosion(inside) & ~np.isnan(top)
    return bool(core.any() and ((top - lowest)[core] < CLEAR_SPREAD).mean() >= CLEAR_SHARE)


def bare_roof(top, lowest, inside, *, floor, has_steeple=False):
    known = inside & ~np.isnan(top)
    is_small = inside.sum() < SMALL_FOOTPRINT
    leafy = known & (top - lowest > SEE_THROUGH_SPREAD) & (top < floor + TALLEST_TREE)
    if not is_small:
        leafy = ndimage.binary_opening(leafy, np.ones((3, 3), bool))
        leafy &= leafy.sum() < MOST_OVERHUNG_SHARE * inside.sum()
    cleaned = np.where(leafy, lowest, top)
    if has_steeple or not is_small or not known.any():
        return cleaned
    half_width = float(ndimage.distance_transform_edt(inside).max())
    hidden = known & (cleaned > np.percentile(cleaned[known], 40) + half_width + CHIMNEY)
    if not hidden.any():
        return cleaned
    return np.where(hidden, fill_gaps(np.where(known & ~hidden, cleaned, np.nan)), cleaned)


def eaves_under_ridge(heights, inside, *, rim):
    half_width = float(ndimage.distance_transform_edt(inside).max())
    return max(rim, float(np.percentile(heights[inside], 95)) - half_width * GENTLEST_PITCH)
