import unittest

import numpy as np

from scan_slice import Slice, edges_by_row, height_rows, parse_slice


def block(west: float, east: float, north: float, south: float, height: float) -> np.ndarray:
    across, down = np.meshgrid(np.arange(west, east, 0.2), np.arange(north, south, 0.2))
    return np.column_stack([across.ravel(), np.full(across.size, height), down.ravel()])


CLOUD = np.vstack([block(0, 30, 0, 10, 0.0), block(8, 20, 2, 8, 6.0)])


class ScanSlice(unittest.TestCase):
    def test_reads_the_edges_of_a_roof_in_each_strip(self) -> None:
        area = Slice(west=0, north=0, east=30, south=10, low=4, high=9)
        rows = {round(middle): (west, east) for middle, west, east, count in edges_by_row(CLOUD, area, 2) if count}
        self.assertEqual(sorted(rows), [3, 5, 7])
        for west, east in rows.values():
            self.assertAlmostEqual(west, 8, delta=0.3)
            self.assertAlmostEqual(east, 20, delta=0.4)

    def test_heights_leave_a_gap_where_nothing_was_hit_in_the_band(self) -> None:
        area = Slice(west=0, north=0, east=30, south=10, low=4, high=9)
        rows = height_rows(CLOUD, area, 5)
        self.assertTrue(np.isnan(rows[0][0]))
        self.assertAlmostEqual(rows[0][2], 6.0)

    def test_the_corners_and_the_band_come_from_plain_text(self) -> None:
        self.assertEqual(parse_slice("238,-42,268,-18", "2,20"), Slice(west=238, north=-42, east=268, south=-18, low=2, high=20))
        with self.assertRaises(ValueError):
            parse_slice("268,-42,238,-18", "2,20")


if __name__ == "__main__":
    unittest.main()
