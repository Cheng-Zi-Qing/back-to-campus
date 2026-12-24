import unittest

import numpy as np

from building_scan import Window, building_ids, height_picture, highest_per_cell, relief_picture, window_around


class HighestPerCell(unittest.TestCase):
    def test_keeps_the_highest_point_of_each_square_metre(self) -> None:
        cloud = np.array([[0.2, 5.0, 0.2], [0.8, 9.0, 0.9], [1.5, 3.0, 0.5], [40.0, 99.0, 0.5]])
        grid = highest_per_cell(cloud, Window(west=0, east=3, north=0, south=1))
        self.assertEqual(grid.shape, (1, 3))
        self.assertEqual(grid[0, 0], 9.0)
        self.assertEqual(grid[0, 1], 3.0)
        self.assertTrue(np.isnan(grid[0, 2]))

    def test_relief_shows_a_narrow_passage_on_a_slope(self) -> None:
        across, down = np.meshgrid(np.arange(0.1, 30, 0.25), np.arange(0.1, 20, 0.25))
        slope = across * 0.5
        passage = (across > 14) & (across < 16) & (down > 9) & (down < 11)
        window = Window(west=0, east=30, north=0, south=20)
        plain, cut = (relief_picture(np.column_stack([across.ravel(), heights.ravel(), down.ravel()]), window) for heights in (slope, slope - 3 * passage))
        self.assertEqual(cut.size, height_picture(np.zeros((20, 30))).size)
        changed = np.abs(np.asarray(cut, dtype=int) - np.asarray(plain, dtype=int)).max(axis=2) > 40
        self.assertGreater(changed[9 * 7 : 11 * 7, 13 * 7 : 17 * 7].mean(), 0.2)
        self.assertEqual(changed[:7 * 7].sum(), 0)

    def test_a_place_can_be_named_or_numbered(self) -> None:
        places = [{"id": "kinnick", "osm": {"id": 5}, "madeOf": [6, 7]}, {"id": "stanley", "osm": {"id": 9}}]
        self.assertEqual(building_ids(places, "kinnick"), [5, 6, 7])
        self.assertEqual(building_ids(places, "12"), [12])

    def test_window_leaves_a_margin_around_the_outline(self) -> None:
        self.assertEqual(window_around([[10.4, 20.6], [30.2, 50.1]], 5), Window(west=5, east=36, north=15, south=56))


if __name__ == "__main__":
    unittest.main()
