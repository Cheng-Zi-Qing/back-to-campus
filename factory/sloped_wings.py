"""Cuts the wings with a sloping roof out of a raised part that also holds flat roofs."""
import numpy as np
from scipy import ndimage

from describe_buildings import LEVEL_SLOPE
from tiers import ring_around

LEAST_WING_AREA = 150
LEAST_REST_AREA = 45
RIDGE_REACH = 2
SPUR_REACH = 3
STEEPEST = 1.4
LEAST_LEVEL_AREA = 150
LEVEL_SHARE = 0.5
MOST_ON_TOP = 0.2


def roofed_parts(tier, heights, slope_of, *, on_top, seen=None):
    """The part itself with its slope, or its sloping wings and the flat rest when only some of it slopes."""
    region = tier["region"]
    is_crowned = (on_top & region).sum() > MOST_ON_TOP * region.sum()
    whole = {**tier, "slope": None if is_crowned else slope_of(region, tier["ring"], seen)}
    if seen == "flat":
        return [whole]
    found = [(wing, ring_around(wing)) for wing in sloping_wings(heights, region & ~on_top)]
    wings = [{**tier, "region": wing, "ring": ring, "slope": slope} for wing, ring in found if (slope := slope_of(wing, ring, seen)) is not None]
    covered = np.logical_or.reduce([wing["region"] for wing in wings]) if wings else np.zeros_like(region)
    rest = parts_of(opened(region & ~covered, 1), LEAST_REST_AREA)
    if not wings or (whole["slope"] is not None and not any(is_level(heights, part) for part in rest)):
        return [whole]
    return [*wings, *({**tier, "region": part, "ring": ring_around(part), "slope": None} for part in rest)]


def is_level(heights, part):
    slopes = np.hypot(*np.gradient(heights))[ndimage.binary_erosion(part)]
    return part.sum() >= LEAST_LEVEL_AREA and np.mean(slopes < LEVEL_SLOPE) > LEVEL_SHARE


def sloping_wings(heights, region):
    smooth = ndimage.median_filter(np.where(region, heights, np.median(heights[region])), size=3)
    slopes = np.hypot(*np.gradient(smooth))
    sloping = region & (slopes > LEVEL_SLOPE) & (slopes < STEEPEST) & ndimage.binary_erosion(region)
    filled = ndimage.binary_closing(np.pad(sloping, RIDGE_REACH), iterations=RIDGE_REACH)[RIDGE_REACH:-RIDGE_REACH, RIDGE_REACH:-RIDGE_REACH]
    return [ndimage.binary_dilation(part) & region for part in parts_of(opened(filled & region, SPUR_REACH), LEAST_WING_AREA)]


def opened(mask, reach):
    return ndimage.binary_opening(np.pad(mask, reach), iterations=reach)[reach:-reach, reach:-reach]


def parts_of(mask, least_area):
    labels, count = ndimage.label(mask)
    return [labels == label for label in range(1, count + 1) if (labels == label).sum() >= least_area]
