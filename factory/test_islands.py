import unittest

import numpy as np

from ground_plan import Canvas, ring_field
from islands import island_field, without_islands

CANVAS = Canvas(west=-20.0, north=-20.0, width=40, depth=40)
LOT = ring_field(CANVAS, [[[-18, -18], [18, -18], [18, 18], [-18, 18]]])
PAVEMENT, DRY_GRASS = (170, 162, 148), (150, 140, 100)


def photo(patches):
    colors = np.empty((*CANVAS.shape, 3), "f4")
    colors[:] = PAVEMENT
    for west, north, east, south in patches:
        colors[CANVAS.row(north):CANVAS.row(south), CANVAS.column(west):CANVAS.column(east)] = DRY_GRASS
    return colors


def at(field, x, z):
    return float(field[CANVAS.row(z), CANVAS.column(x)])


class IslandsTest(unittest.TestCase):
    def test_a_strip_of_dry_grass_in_a_car_park_is_an_island(self):
        islands = island_field(CANVAS, LOT, photo([(-2, -10, 2, 10)]), [])
        self.assertGreater(at(islands, 0, 0), 0)
        self.assertLess(at(islands, 6, 0), 0)
        self.assertLess(at(without_islands(LOT, islands), 0, 0), 0)
        self.assertGreater(at(without_islands(LOT, islands), 6, 0), 0)

    def test_a_yellow_car_is_not_an_island(self):
        self.assertLess(island_field(CANVAS, LOT, photo([(5, 5, 6.5, 8)]), []).max(), 0)

    def test_a_tree_in_a_car_park_stands_on_its_own_island(self):
        islands = island_field(CANVAS, LOT, photo([]), [{"x": 8.0, "z": -6.0}])
        self.assertGreater(at(islands, 8, -6), 1)
        self.assertLess(at(islands, 11, -6), 0)

    def test_grass_and_trees_outside_the_car_park_make_none(self):
        lot = ring_field(CANVAS, [[[-18, -18], [-6, -18], [-6, 18], [-18, 18]]])
        self.assertLess(island_field(CANVAS, lot, photo([(4, -10, 9, 10)]), [{"x": 12.0, "z": 0.0}]).max(), 0)


if __name__ == "__main__":
    unittest.main()
