import unittest

import numpy as np

from sloped_wings import roofed_parts
from tier_roofs import tier_slope
from tiers import ring_around

SHAPE = (40, 80)
REGION = np.zeros(SHAPE, bool)
REGION[5:35, 5:75] = True
NOTHING = np.zeros(SHAPE, bool)
COLUMNS = np.arange(SHAPE[1])[None, :] + 0.5
FLAT = np.full(SHAPE, 12.0)
GABLED_WEST = np.where(COLUMNS < 25, 17 - 0.5 * np.abs(COLUMNS - 15), 12.0) * np.ones(SHAPE)
WHOLE_GABLE = 18 - 0.5 * np.abs(np.arange(SHAPE[0])[:, None] + 0.5 - 20) * np.ones(SHAPE)


def parts(heights, *, on_top=NOTHING, seen=None):
    slope_of = lambda region, ring, looked: tier_slope(heights, region, [list(map(float, point)) for point in ring], shift=(0, 0), seen=looked)
    tier = {"ring": ring_around(REGION), "region": REGION, "base": 5.0, "top": 12.0}
    return roofed_parts(tier, heights, slope_of, on_top=on_top, seen=seen)


class RoofedPartsTest(unittest.TestCase):
    def test_a_flat_part_stays_whole(self):
        [part] = parts(FLAT)
        self.assertIsNone(part["slope"])

    def test_one_roof_over_everything_stays_whole(self):
        [part] = parts(WHOLE_GABLE)
        self.assertAlmostEqual(part["slope"]["pitch"], 0.5, delta=0.1)

    def test_a_sloping_wing_is_cut_from_the_flat_rest(self):
        wing, rest = parts(GABLED_WEST)
        self.assertAlmostEqual(wing["slope"]["pitch"], 0.5, delta=0.1)
        self.assertIsNone(rest["slope"])
        self.assertLess(max(x for x, _ in wing["ring"]), 29)
        self.assertGreater(min(x for x, _ in rest["ring"]), 21)

    def test_a_small_stair_tower_does_not_flatten_the_roof(self):
        tower = NOTHING.copy()
        tower[15:20, 30:36] = True
        [part] = parts(np.where(tower, 24.0, WHOLE_GABLE), on_top=tower)
        self.assertIsNotNone(part["slope"])

    def test_a_photo_of_a_flat_roof_wins(self):
        [part] = parts(GABLED_WEST, seen="flat")
        self.assertIsNone(part["slope"])


if __name__ == "__main__":
    unittest.main()
