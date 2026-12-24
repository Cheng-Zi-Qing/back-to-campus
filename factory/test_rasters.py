import math
import unittest

import numpy as np

from rasters import choose_viewpoint, fill_gaps


class FillGaps(unittest.TestCase):
    def test_a_hole_in_a_slope_is_bridged_smoothly(self):
        slope = np.tile(np.arange(64, dtype="f4"), (64, 1))
        holed = slope.copy()
        holed[20:40, 20:40] = np.nan
        self.assertLess(np.abs(fill_gaps(holed) - slope).max(), 3.0)

    def test_known_cells_are_kept(self):
        grid = np.full((32, 32), np.nan, "f4")
        grid[3, 4], grid[30, 30] = 5, 9
        filled = fill_gaps(grid)
        self.assertEqual((filled[3, 4], filled[30, 30]), (5, 9))
        self.assertFalse(np.isnan(filled).any())


class ChooseViewpoint(unittest.TestCase):
    def test_stands_on_the_open_side_and_faces_the_building(self):
        blocked = np.zeros((200, 200), bool)
        blocked[:, 115:] = True
        blocked[90:110, 90:110] = True
        spot = choose_viewpoint((100, 100, 10), blocked)
        self.assertLess(spot["x"], 90)
        self.assertGreater(-math.sin(spot["heading"]), 0.5)


if __name__ == "__main__":
    unittest.main()
