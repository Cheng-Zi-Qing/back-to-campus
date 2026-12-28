import numpy as np
from scipy import ndimage

BROADEST_ARM = 9
LEAST_RISE = 8.0
SHORTEST_ARM = 25.0


def without_crane_arms(heights, inside):
    level = ndimage.grey_opening(np.where(inside, heights, heights.max()), size=(BROADEST_ARM, BROADEST_ARM), mode="nearest")
    regions, count = ndimage.label(inside & (heights - level > LEAST_RISE), structure=np.ones((3, 3)))
    arms = np.zeros(heights.shape, bool)
    for number, (rows, columns) in enumerate(ndimage.find_objects(regions, count), start=1):
        if np.hypot(rows.stop - rows.start, columns.stop - columns.start) >= SHORTEST_ARM:
            arms |= regions == number
    return np.where(arms, level, heights)


def capped_roof(heights, caps):
    for inside, height in caps:
        heights = np.where(inside, np.minimum(heights, height), heights)
    return heights


def capped_single_roof(settled, measured, one_roof):
    if not one_roof["caps"]:
        return settled
    return np.where(one_roof["inside"], capped_roof(measured, one_roof["caps"]), settled)
