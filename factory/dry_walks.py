"""Walks and drives along the river are dry: where the scan put them a little under the water, the bank is raised to carry them."""
import numpy as np
from ground_plan import PER_METER, WALK_KINDS, line_field

DRY = 0.35
RAISED_KINDS = {*WALK_KINDS, "service"}
SHOULDER, SLOPE = 0.6, 2.0
DEEPEST = 2.5


def raised_walks(ground, lines, canvas, water_level):
    walks = [line for line in lines if line["kind"] in RAISED_KINDS]
    if not walks:
        return ground
    rows, columns = canvas.shape[0] // PER_METER, canvas.shape[1] // PER_METER
    reach = line_field(canvas, walks).reshape(rows, PER_METER, columns, PER_METER).max(axis=(1, 3))
    share = np.clip((reach + SHOULDER + SLOPE) / SLOPE, 0, 1)
    dry = water_level + DRY
    is_shallow = (ground < dry) & (ground > dry - DEEPEST)
    return np.where(is_shallow, ground + (dry - ground) * share, ground)
