import unittest
from types import SimpleNamespace

import numpy as np
from grading import grade_terrain, with_planting, without_deck_tops, without_seat_heaps, without_wall_spill

EVERYWHERE = np.ones((4, 10), bool)
LEFT = np.zeros((4, 10), bool)
LEFT[:, :5] = True


def site_with(mask):
    return SimpleNamespace(west=0, north=0, raster=lambda rings: mask)


class Grading(unittest.TestCase):
    def test_the_top_deck_of_a_parking_ramp_is_not_ground(self):
        ground, built = np.full((20, 30), -12.0), np.zeros((20, 30), bool)
        built[5:15, 8:22] = True
        ground[4:16, 7:23] = -1
        cleared = without_deck_tops(ground, [built])
        self.assertLess(cleared[built].max(), -11)
        self.assertTrue((cleared[~built] < -11).all())

    def test_a_high_floor_inside_does_not_heap_earth_against_the_wall_outside(self):
        ground, built = np.full((20, 30), -1.4), np.zeros((20, 30), bool)
        built[5:15, 8:22] = True
        ground[4:16, 7:23] = 2.6
        cleared = without_wall_spill(ground, built)
        self.assertTrue((cleared[~built] == np.float32(-1.4)).all() or np.allclose(cleared[~built], -1.4))
        self.assertTrue(np.allclose(cleared[6, 9:21], -1.4))

    def test_a_slope_a_low_porch_and_a_cellar_are_left_alone(self):
        built = np.zeros((20, 40), bool)
        built[5:15, 10:30] = True
        for ground in (np.tile(np.linspace(-6, 0, 40), (20, 1)), np.where(built, 0.8, 0.0), np.where(built, -3.0, 0.0)):
            self.assertTrue(np.array_equal(without_wall_spill(ground, built), ground))

    def test_a_house_on_a_slope_keeps_its_floor_beyond_the_strip_by_the_wall(self):
        built = np.zeros((20, 40), bool)
        built[5:15, 10:30] = True
        ground = np.where(built, 3.0, 0.0)
        self.assertTrue((without_wall_spill(ground, built)[9:11, 15:25] == 3.0).all())

    def test_seat_rows_do_not_heap_earth_higher_than_the_walk_around_the_stand(self):
        stand = np.zeros((20, 30), bool)
        stand[5:15, 8:22] = True
        ground = np.full((20, 30), 8.0)
        ground[:, 18:] = -1.2
        ground[5:15, 14:18] = 10.2
        level = without_seat_heaps(ground, [stand])
        self.assertEqual(level[stand].max(), 8.0)
        self.assertEqual(level[10, 20], -1.2)
        self.assertTrue(np.array_equal(level[~stand], ground[~stand]))

    def test_the_slope_a_ramp_stands_on_is_kept_outside_its_walls(self):
        slope, built = np.tile(np.linspace(-12, 0, 40), (20, 1)), np.zeros((20, 40), bool)
        built[5:15, 10:30] = True
        decked = np.where(built, 0.0, slope)
        cleared = without_deck_tops(decked, [built])
        self.assertTrue(np.allclose(cleared[:3], slope[:3]))
        self.assertLess(abs(cleared[10, 11] - slope[10, 11]), 1.5)

    def test_a_pit_is_filled_to_the_level_and_the_rest_is_left(self):
        graded = grade_terrain(site_with(LEFT), np.full((4, 10), -16.0), [{"ring": [], "height": -14}])
        self.assertTrue((graded[:, :5] == -14).all())
        self.assertTrue((graded[:, 5:] == -16).all())

    def test_a_bank_rises_evenly_and_stays_level_beyond_its_ends(self):
        graded = grade_terrain(site_with(EVERYWHERE), np.zeros((4, 10)), [{"ring": [], "from": [2, 0, 10], "to": [6, 0, 14]}])
        self.assertEqual(graded[0].tolist(), [10, 10, 10.5, 11.5, 12.5, 13.5, 14, 14, 14, 14])

    def test_the_measured_ground_is_not_changed_in_place(self):
        ground = np.zeros((4, 10))
        grade_terrain(site_with(LEFT), ground, [{"ring": [], "height": 3}])
        self.assertTrue((ground == 0).all())


class Planting(unittest.TestCase):
    def test_a_planted_area_is_unpaved_and_leaves_paving_beside_it(self):
        paved, planted = np.array([3.0, 3.0, 3.0]), np.array([2.0, -1.0, -8.0])
        self.assertEqual(with_planting(paved, planted).tolist(), [-2, 1, 3])


if __name__ == "__main__":
    unittest.main()
