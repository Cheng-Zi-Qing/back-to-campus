"""Roofs of the raised parts of a building, measured from the scan before those parts are flattened away."""
import numpy as np
from scipy import ndimage

from describe_buildings import LEVEL_SLOPE, is_pitched, measured_form, roof_pitch

LEAST_PITCH = 0.2
LEAST_AGREEING = 0.6
MOST_LEVEL = 0.1
LEAST_RISE = 0.25
LEAST_CLIMB = 0.75
SAME_PITCH = (0.65, 1.35)
RIM_CELLS = 3
RIM_TO_WALL = 1.3
RIM_PERCENTILE, PEAK_PERCENTILE = 45, 97


def tier_slope(heights, region, ring, *, shift, seen=None):
    pitch, form = roof_pitch(heights, region), measured_form(ring, region, (shift, heights))
    if seen == "flat" or pitch is None or form is None:
        return None
    rim = heights[region & ~ndimage.binary_erosion(region, iterations=RIM_CELLS)]
    usual_rim, middle = float(np.percentile(rim, RIM_PERCENTILE)), float(np.median(heights[region]))
    if seen is None and not (is_pitched(heights, region) and pitch >= LEAST_PITCH and middle - usual_rim > LEAST_RISE and (has_even_slopes(heights, region) or climbs_from_the_eaves(heights, region))):
        return None
    eaves = usual_rim - RIM_TO_WALL * pitch
    half_width = float(ndimage.distance_transform_edt(region).max())
    steepest = (float(np.percentile(heights[region], PEAK_PERCENTILE)) - eaves) / half_width
    if steepest <= 0:
        return None
    return {**form, "isHipped": form["isHipped"] if seen is None else seen == "hip", "pitch": round(min(pitch, steepest), 2), "eaves": round(eaves, 2), "middle": round(middle, 2)}


def climbs_from_the_eaves(heights, region):
    """Dormers and branches break up the slopes; the roof as a whole still rises with the distance from its edge."""
    inner = ndimage.binary_erosion(region)
    distance = ndimage.distance_transform_edt(region)[inner]
    smooth = ndimage.median_filter(np.where(region, heights, np.median(heights[region])), size=5)[inner]
    if len(distance) == 0 or np.ptp(smooth) == 0 or np.ptp(distance) == 0:
        return False
    return bool(np.corrcoef(distance, smooth)[0, 1] > LEAST_CLIMB)


def has_even_slopes(heights, region):
    smooth = ndimage.median_filter(np.where(region, heights, np.median(heights[region])), size=3)
    slopes = np.hypot(*np.gradient(smooth))[ndimage.binary_erosion(region, iterations=2)]
    sloping = slopes[slopes > LEVEL_SLOPE]
    if len(sloping) == 0:
        return False
    usual = np.median(sloping)
    agreeing = np.mean((slopes > SAME_PITCH[0] * usual) & (slopes < SAME_PITCH[1] * usual))
    return bool(agreeing > LEAST_AGREEING and np.mean(slopes < LEVEL_SLOPE) <= MOST_LEVEL)
