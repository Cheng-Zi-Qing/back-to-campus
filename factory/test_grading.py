import unittest
from types import SimpleNamespace

import numpy as np
from grading import grade_terrain, with_planting

EVERYWHERE = np.ones((4, 10), bool)
LEFT = np.zeros((4, 10), bool)
LEFT[:, :5] = True


def site_with(mask):
    return SimpleNamespace(west=0, north=0, raster=lambda rings: mask)


class Grading(unittest.TestCase):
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
