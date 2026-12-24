import unittest

import numpy as np

from tier_roofs import tier_slope

SIZE = 30
INSIDE = np.zeros((SIZE, SIZE), bool)
INSIDE[5:25, 3:27] = True
RING = [[3, 5], [27, 5], [27, 25], [3, 25]]
ROWS = np.arange(SIZE)[:, None] + 0.5


GABLE = np.broadcast_to(20 - 0.5 * np.abs(ROWS - 15), (SIZE, SIZE))


def tier(heights, seen=None):
    return tier_slope(heights, INSIDE, RING, shift=(0, 0), seen=seen)


class TierSlopeTest(unittest.TestCase):
    def test_a_raised_part_under_a_gable_keeps_its_slope_and_eaves(self):
        slope = tier(GABLE)
        self.assertAlmostEqual(slope["pitch"], 0.5, delta=0.1)
        self.assertAlmostEqual(slope["eaves"], 15.7, delta=1)
        self.assertAlmostEqual(slope["middle"], 17.5, delta=0.5)
        self.assertAlmostEqual(abs(slope["ridge"][0]), 1, delta=0.05)

    def test_a_flat_part_has_no_slope(self):
        self.assertIsNone(tier(np.full((SIZE, SIZE), 12.0)))

    def test_a_ragged_roof_is_not_a_slope(self):
        self.assertIsNone(tier(12 + np.random.default_rng(3).normal(0, 1.5, (SIZE, SIZE))))

    def test_dormers_do_not_hide_a_slope(self):
        columns = np.arange(SIZE)[None, :] + 0.5
        dormered = 14 + 0.5 * np.minimum(np.minimum(ROWS - 5, 25 - ROWS), np.minimum(columns - 3, 27 - columns)) * np.ones((SIZE, SIZE))
        for left in range(4, 26, 5):
            dormered[7:11, left:left + 2] = 16.6
            dormered[19:23, left:left + 2] = 16.6
        self.assertIsNotNone(tier(dormered))

    def test_a_photo_overrules_the_scan_both_ways(self):
        self.assertIsNone(tier(GABLE, seen="flat"))
        decked = np.minimum(GABLE, 17.0)
        self.assertIsNone(tier(decked))
        self.assertTrue(tier(decked, seen="hip")["isHipped"])

    def test_the_ridge_never_rises_above_what_was_measured(self):
        slope = tier(np.minimum(GABLE, 17.0), seen="hip")
        self.assertLessEqual(slope["eaves"] + slope["pitch"] * 10, 17.2)


if __name__ == "__main__":
    unittest.main()
