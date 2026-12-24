import unittest

import numpy as np

from roof_cover import bare_roof, eaves_under_ridge, is_clear_roof

INSIDE = np.pad(np.ones((10, 14), bool), 2)
LARGE = np.pad(np.ones((40, 40), bool), 2)


def flat(shape, height):
    return np.full(shape, height, "f4")


class BareRoofTest(unittest.TestCase):
    def test_a_tree_over_a_small_roof_gives_way_to_the_roof_below_it(self):
        top, lowest = flat(INSIDE.shape, 6), flat(INSIDE.shape, 5.8)
        top[3:8, 3:8] = 17
        np.testing.assert_allclose(bare_roof(top, lowest, INSIDE, floor=0), np.where(top > 10, 5.8, 6), atol=1e-5)

    def test_a_canopy_too_dense_to_see_through_is_filled_from_the_roof_around_it(self):
        top = flat(INSIDE.shape, 6)
        top[3:7, 3:7] = 19
        self.assertLess(bare_roof(top, top.copy(), INSIDE, floor=0).max(), 6.5)

    def test_a_steep_house_roof_stays(self):
        rows = np.arange(INSIDE.shape[0], dtype="f4")
        ridge = np.repeat((5 + 6 - np.abs(rows - 6.5))[:, None], INSIDE.shape[1], axis=1)
        np.testing.assert_array_equal(bare_roof(ridge, ridge - 0.8, INSIDE, floor=0), ridge)

    def test_a_steeple_stays_on_a_place_of_worship(self):
        top = flat(INSIDE.shape, 6)
        top[5:8, 5:8] = 24
        np.testing.assert_array_equal(bare_roof(top, top - 0.5, INSIDE, floor=0, has_steeple=True), top)

    def test_the_edge_of_a_tower_on_a_large_building_does_not_shrink(self):
        top, lowest = flat(LARGE.shape, 10), flat(LARGE.shape, 10)
        top[10:20, 10:20], lowest[11:19, 11:19] = 25, 25
        np.testing.assert_array_equal(bare_roof(top, lowest, LARGE, floor=0), top)

    def test_a_tree_over_the_corner_of_a_large_building_is_removed(self):
        top, lowest = flat(LARGE.shape, 10), flat(LARGE.shape, 10)
        top[2:9, 2:9] = 18
        self.assertEqual(bare_roof(top, lowest, LARGE, floor=0).max(), 10)

    def test_nothing_taller_than_a_tree_is_taken_for_one(self):
        top, lowest = flat(LARGE.shape, 45), flat(LARGE.shape, 45)
        lowest[5:12, 5:12] = 8
        np.testing.assert_array_equal(bare_roof(top, lowest, LARGE, floor=0), top)

    def test_a_large_glass_roof_is_not_taken_for_a_wood(self):
        top, lowest = flat(LARGE.shape, 14), flat(LARGE.shape, 14)
        lowest[5:35, 5:35] = 6
        np.testing.assert_array_equal(bare_roof(top, lowest, LARGE, floor=0), top)

    def test_cells_outside_the_building_and_without_points_are_left_alone(self):
        top = flat(INSIDE.shape, 6)
        top[0, 0], top[5, 5] = 30, np.nan
        cleaned = bare_roof(top, flat(INSIDE.shape, 5), INSIDE, floor=0)
        self.assertEqual(cleaned[0, 0], 30)
        self.assertTrue(np.isnan(cleaned[5, 5]))


class ClearRoofTest(unittest.TestCase):
    inside = np.ones((10, 14), bool)

    def test_a_roof_the_laser_hits_only_on_top_is_clear(self):
        top = np.full(self.inside.shape, 12.0)
        self.assertTrue(is_clear_roof(top, top - 0.3, self.inside))

    def test_a_roof_under_a_tree_is_not(self):
        top = np.full(self.inside.shape, 12.0)
        lowest = top - 0.3
        lowest[:, :6] -= 9
        self.assertFalse(is_clear_roof(top, lowest, self.inside))

    def test_walls_seen_at_the_rim_do_not_count(self):
        top = np.full(self.inside.shape, 12.0)
        lowest = np.zeros(self.inside.shape)
        lowest[1:-1, 1:-1] = 11.8
        self.assertTrue(is_clear_roof(top, lowest, self.inside))

    def test_a_roof_without_points_is_not_clear(self):
        nothing = np.full(self.inside.shape, np.nan)
        self.assertFalse(is_clear_roof(nothing, nothing, self.inside))


class EavesTest(unittest.TestCase):
    GABLE = np.repeat((9 - np.abs(np.arange(INSIDE.shape[0]) - 6.5) * 0.5)[:, None], INSIDE.shape[1], axis=1)

    def test_a_low_porch_does_not_pull_down_the_eaves_of_the_house(self):
        self.assertAlmostEqual(eaves_under_ridge(self.GABLE, INSIDE, rim=3.0), 6.3, delta=0.4)

    def test_eaves_measured_higher_are_kept(self):
        self.assertEqual(eaves_under_ridge(self.GABLE, INSIDE, rim=7.5), 7.5)


if __name__ == "__main__":
    unittest.main()
