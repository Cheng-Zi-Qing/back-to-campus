import numpy as np
from scipy import ndimage

from ground_plan import PER_METER, REACH, Canvas, Field

SOIL_YELLOW = 0.115
LEAST_GREEN = 0.004
COLOR_BLUR = 1.0
NARROWEST_CELLS = 2
SMALLEST_ISLAND = 10
TREE_ISLAND = 1.7
EDGE_BLUR = 1.0


def bare_soil(colors: Field) -> Field:
    red, green, blue = (ndimage.gaussian_filter(colors[..., channel].astype("f4"), COLOR_BLUR) for channel in range(3))
    total = red + green + blue + 1
    return ((red + green - 2 * blue) / total > SOIL_YELLOW) & ((2 * green - red - blue) / total > LEAST_GREEN)


def island_field(canvas: Canvas, parking: Field, colors: Field, trees: list[dict]) -> Field:
    soil = bare_soil(colors) & (parking > 0)
    soil = ndimage.binary_opening(ndimage.binary_closing(soil, iterations=NARROWEST_CELLS), iterations=NARROWEST_CELLS)
    patches, count = ndimage.label(soil)
    sizes = np.bincount(patches.ravel(), minlength=count + 1)
    soil &= sizes[patches] >= SMALLEST_ISLAND * PER_METER**2
    if soil.any():
        inside, outside = (ndimage.distance_transform_edt(side).astype("f4") for side in (soil, ~soil))
        field = np.clip(ndimage.gaussian_filter((inside - outside) / PER_METER, EDGE_BLUR), -REACH, REACH)
    else:
        field = np.full(canvas.shape, -REACH, "f4")
    for tree in trees:
        if parking[canvas.row(tree["z"]), canvas.column(tree["x"])] <= 0:
            continue
        window = canvas.around([[tree["x"], tree["z"]]], TREE_ISLAND + REACH)
        x, z = canvas.grid(window)
        field[window] = np.maximum(field[window], TREE_ISLAND - np.hypot(x - tree["x"], z - tree["z"]))
    return field


def without_islands(paved: Field, islands: Field) -> Field:
    return np.minimum(paved, -islands)
