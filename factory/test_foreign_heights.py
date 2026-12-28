import unittest

import numpy as np

from foreign_heights import capped_roof, capped_single_roof, without_crane_arms


EVERYWHERE = np.ones((80, 80), bool)


def roof(high=36.0):
    return np.full((80, 80), high)


class CraneArms(unittest.TestCase):
    def test_a_long_thin_arm_high_over_the_roof_is_taken_out(self):
        heights = roof()
        for step in range(60):
            heights[10 + step // 2:14 + step // 2, 10 + step] = 57
        self.assertTrue((without_crane_arms(heights, EVERYWHERE) == 36).all())

    def test_a_stair_tower_a_broad_block_and_a_low_parapet_stay(self):
        heights = roof()
        heights[10:15, 10:24] = 46
        heights[30:44, 5:75] = 57
        heights[60:63, 5:75] = 39
        self.assertTrue((without_crane_arms(heights, EVERYWHERE) == heights).all())

    def test_a_narrow_wing_along_the_outer_wall_stays(self):
        inside = np.zeros((80, 80), bool)
        inside[10:70, 10:18] = inside[62:70, 10:70] = True
        heights = np.where(inside, 38.0, 0.0)
        self.assertTrue((without_crane_arms(heights, inside) == heights).all())


class RoofCaps(unittest.TestCase):
    def test_the_scan_of_a_tower_made_by_hand_is_cut_down_to_the_roof_it_stands_on(self):
        heights, tower = roof(32.0), np.zeros((80, 80), bool)
        heights[20:35, 20:35] = 37
        tower[18:37, 18:37] = True
        self.assertTrue((capped_roof(heights, [(tower, 32.0)]) == 32).all())

    def test_what_is_lower_than_the_cap_stays_low(self):
        heights, tower = roof(20.0), np.ones((80, 80), bool)
        self.assertTrue((capped_roof(heights, [(tower, 32.0)]) == 20).all())


class SingleRoofTest(unittest.TestCase):
    def test_a_cap_takes_the_smear_of_a_tall_neighbor_off_one_roof_and_leaves_the_neighbor(self):
        inside = np.zeros((6, 6), bool)
        inside[1:5, 2:4] = True
        measured = np.full((6, 6), 1.0)
        measured[1] = 29.0
        kept = capped_single_roof(np.full((6, 6), np.nan), measured, {"inside": inside, "caps": [(np.ones((6, 6), bool), 1.2)]})
        self.assertTrue((kept[1, 2:4] == 1.2).all())
        self.assertTrue((kept[2:5, 2:4] == 1.0).all())
        self.assertTrue(np.isnan(kept[~inside]).all())

    def test_without_a_cap_nothing_is_settled(self):
        settled = np.full((3, 3), np.nan)
        self.assertTrue(np.isnan(capped_single_roof(settled, np.ones((3, 3)), {"inside": np.ones((3, 3), bool), "caps": []})).all())
