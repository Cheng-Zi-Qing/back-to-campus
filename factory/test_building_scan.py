import unittest

import numpy as np

from building_scan import Window, highest_per_cell, window_around


class HighestPerCell(unittest.TestCase):
    def test_keeps_the_highest_point_of_each_square_metre(self) -> None:
        cloud = np.array([[0.2, 5.0, 0.2], [0.8, 9.0, 0.9], [1.5, 3.0, 0.5], [40.0, 99.0, 0.5]])
        grid = highest_per_cell(cloud, Window(west=0, east=3, north=0, south=1))
        self.assertEqual(grid.shape, (1, 3))
        self.assertEqual(grid[0, 0], 9.0)
        self.assertEqual(grid[0, 1], 3.0)
        self.assertTrue(np.isnan(grid[0, 2]))

    def test_window_leaves_a_margin_around_the_outline(self) -> None:
        self.assertEqual(window_around([[10.4, 20.6], [30.2, 50.1]], 5), Window(west=5, east=36, north=15, south=56))


if __name__ == "__main__":
    unittest.main()
