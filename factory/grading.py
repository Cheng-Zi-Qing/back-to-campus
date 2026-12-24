"""Ground that the scan shows wrongly, such as a building pit: set to a level or a slope the school file gives."""
import numpy as np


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
