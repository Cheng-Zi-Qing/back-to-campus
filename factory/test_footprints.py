import unittest

import numpy as np
from footprints import best_shift, fit_of, flat_standing

HOUSE = [(20, 20), (40, 20), (40, 32), (20, 32)]


def roof_at(left, top, right, bottom):
    roof = np.zeros((60, 70), bool)
    roof[top:bottom, left:right] = True
    return roof


class FitTest(unittest.TestCase):
    def test_an_outline_right_on_its_roof_is_fully_covered_and_needs_no_move(self):
        fit = fit_of(HOUSE, roof_at(20, 20, 40, 32), np.zeros((60, 70), bool))
        self.assertGreater(fit["covered"], 0.98)
        self.assertEqual(fit["shift"], (0, 0))

    def test_an_outline_beside_its_roof_tells_how_far_and_which_way(self):
        self.assertEqual(fit_of(HOUSE, roof_at(23, 18, 43, 30), np.zeros((60, 70), bool))["shift"], (3, -2))

    def test_a_small_outline_inside_a_large_roof_is_centred_not_called_right(self):
        self.assertGreater(fit_of(HOUSE, roof_at(14, 20, 46, 32), np.zeros((60, 70), bool))["spilled"], 0.3)

    def test_the_roof_of_the_next_building_does_not_pull_the_outline(self):
        roof = roof_at(20, 20, 40, 32) | roof_at(40, 20, 60, 32)
        self.assertEqual(fit_of(HOUSE, roof, roof_at(40, 20, 60, 32))["shift"], (0, 0))

    def test_a_flat_roof_is_told_from_a_tree_of_the_same_height(self):
        rng = np.random.default_rng(1)
        x, z = rng.uniform(0, 20, 9000), rng.uniform(0, 10, 9000)
        height = np.where(x < 10, 8 + rng.normal(0, 0.05, 9000), rng.uniform(3, 13, 9000))
        found = flat_standing(np.c_[x, height, z], np.zeros((10, 20)), (0, 0))
        self.assertGreater(found[1:9, 1:9].mean(), 0.95)
        self.assertLess(found[:, 11:].mean(), 0.1)

    def test_low_ground_without_any_point_is_not_a_roof(self):
        self.assertFalse(flat_standing(np.zeros((0, 3)), np.full((10, 20), -13.0), (0, 0)).any())

    def test_an_even_field_leaves_the_outline_where_it_is(self):
        self.assertEqual(best_shift({(0, 0): 0.5, (4, 4): 0.5, (-1, 0): 0.5}), (0, 0))


if __name__ == "__main__":
    unittest.main()
