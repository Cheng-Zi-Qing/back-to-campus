import unittest

import numpy as np

from scan_map import Box, heights_of, picture_of, scale_for, without_pinholes


class ScanMap(unittest.TestCase):
    box = Box(west=0, north=0, east=4, south=2)

    def test_each_cell_shows_the_middle_height_and_an_empty_one_stays_open(self) -> None:
        cloud = np.array([[0.1, 3, 0.1], [0.2, 5, 0.2], [0.3, 9, 0.3], [3.9, 7, 1.9], [4.1, 50, 1], [1, 50, -0.1]])
        heights = heights_of(cloud, self.box, 1.0)
        self.assertEqual(heights.shape, (2, 4))
        self.assertEqual((heights[0, 0], heights[1, 3]), (5, 7))
        self.assertEqual(np.isnan(heights).sum(), 6)

    def test_only_gaps_of_one_cell_are_filled(self) -> None:
        filled = without_pinholes(np.array([[4.0, np.nan, np.nan, np.nan, np.nan, 8.0]]))
        self.assertEqual(filled[0, 1], 4)
        self.assertEqual(filled[0, 4], 8)
        self.assertEqual(np.isnan(filled).sum(), 2)

    def test_the_picture_has_the_proportions_of_the_box(self) -> None:
        heights = np.array([[0.0, 1, 2, np.nan], [0, 1, 2, 3]])
        self.assertEqual(picture_of(heights, self.box, 100).size, (400, 200))

    def test_a_large_box_is_drawn_smaller_so_that_it_can_still_be_read(self) -> None:
        self.assertGreater(scale_for(self.box), scale_for(Box(west=0, north=0, east=200, south=80)))
        wide = Box(west=0, north=0, east=200, south=80)
        self.assertLessEqual(200 * scale_for(wide), 1000)

    def test_a_box_that_is_turned_round_is_refused(self) -> None:
        with self.assertRaises(ValueError):
            Box.read("4,0,0,2")


if __name__ == "__main__":
    unittest.main()
