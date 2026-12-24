import unittest

import numpy as np

from building_scan import Window
from proportions import false_gaps, hollows, meters_to_stand, missing_masts, missing_openings, returns_at

WINDOW = Window(west=0, east=40, north=0, south=40)
FIELD = {"center": {"x": 20, "z": 20}, "wide": 10, "long": 20}


class FalseGaps(unittest.TestCase):
    def setUp(self):
        self.solid = np.full((80, 80), 10.0)
        self.split = self.solid.copy()
        self.split[:, 40:43] = 0

    def test_reports_a_narrow_gap_the_scan_does_not_have(self):
        found = false_gaps(self.split, np.full((40, 40), 10.0), 2, WINDOW)
        self.assertEqual(len(found), 1)
        self.assertAlmostEqual(found[0]["x"], 20.5, delta=0.5)

    def test_accepts_a_gap_that_is_really_there(self):
        scanned = np.full((40, 40), 10.0)
        scanned[:, 20:22] = 0
        self.assertEqual(false_gaps(self.split, scanned, 2, WINDOW), [])

    def test_accepts_a_wide_street_between_two_buildings(self):
        street = self.solid.copy()
        street[:, 30:50] = 0
        self.assertEqual(false_gaps(street, np.full((40, 40), 10.0), 2, WINDOW), [])


class Hollows(unittest.TestCase):
    def found(self, model, real):
        return hollows(np.full((80, 80), model), np.full((40, 40), real), np.full((40, 40), real), per_meter=2, window=WINDOW)

    def test_reports_ground_where_every_return_is_high_above(self):
        self.assertEqual([hollow["kind"] for hollow in self.found(0.0, 12.0)], ["missing"])

    def test_reports_a_wall_above_every_return(self):
        self.assertEqual([hollow["kind"] for hollow in self.found(12.0, 0.0)], ["extra"])

    def test_accepts_a_surface_close_to_the_returns(self):
        self.assertEqual(self.found(11.0, 12.0), [])

    def test_uses_returns_of_every_class(self):
        cloud = np.array([[1.5, height, 1.5, 1] for height in (9, 10, 11, 12)], dtype="f4")
        self.assertEqual(returns_at(cloud, WINDOW, 0.1)[1, 1], 9)
        self.assertEqual(returns_at(cloud, WINDOW, 1)[1, 1], 12)
        self.assertTrue(np.isnan(returns_at(cloud[:2], WINDOW, 0.1)[1, 1]))


class MissingMasts(unittest.TestCase):
    def setUp(self):
        ground = [[x + 0.5, 0, z + 0.5, 2] for x in range(40) for z in range(40) for _ in range(3)]
        self.mast = np.array([*ground, *([20 + step % 3, 28 + step % 2, 20.5, 1] for step in range(12))], dtype="f4")
        self.bird = np.array([*ground, [20, 60, 20, 1]], dtype="f4")

    def found(self, cloud, model=None):
        return missing_masts(cloud, np.zeros((80, 80)) if model is None else model, per_meter=2, window=WINDOW)

    def test_reports_a_tall_thin_thing_that_is_not_drawn(self):
        self.assertEqual([(mast["top"], mast["base"]) for mast in self.found(self.mast)], [(29.0, 0.0)])

    def test_accepts_a_mast_that_is_drawn(self):
        model = np.zeros((80, 80))
        model[41, 42] = 29
        self.assertEqual(self.found(self.mast, model), [])

    def test_ignores_a_single_return_in_the_air(self):
        self.assertEqual(self.found(self.bird), [])


    def test_finds_a_mast_close_to_a_high_wall(self):
        wall = np.array([[x + share, 20, z + 0.5, 6] for x in range(24, 40) for z in range(40) for share in (0.2, 0.5, 0.8)], dtype="f4")
        beside = self.mast[~((self.mast[:, 0] > 24) & (self.mast[:, 1] == 0))]
        thick = np.repeat(beside, 3, axis=0)
        self.assertEqual(len(self.found(np.vstack([thick, wall]))), 1)


class MissingOpenings(unittest.TestCase):
    def setUp(self):
        self.stand = np.tile(np.arange(40) * 0.5, (40, 1))
        self.scan = self.stand.copy()
        self.scan[10:14, 20:23] -= 2.5

    def found(self, model, scan):
        return missing_openings(np.kron(model, np.ones((2, 2))), scan, per_meter=2, window=WINDOW)

    def test_reports_a_hole_in_a_stand_that_ours_does_not_have(self):
        found = self.found(self.stand, self.scan)
        self.assertEqual(len(found), 1)
        self.assertAlmostEqual(found[0]["z"], 12, delta=0.6)

    def test_accepts_a_hole_that_is_drawn(self):
        self.assertEqual(self.found(self.scan, self.scan), [])

    def test_ignores_returns_that_went_through_a_roof(self):
        scan = self.stand.copy()
        scan[10:14, 20:23] -= 30
        self.assertEqual(self.found(self.stand, scan), [])

    def test_does_not_take_the_space_between_cars_for_an_opening(self):
        cars = np.full((40, 40), 9.5)
        cars[10:14, 20:23] = 8
        self.assertEqual(self.found(np.full((40, 40), 8.0), cars), [])


class MetersToStand(unittest.TestCase):
    def test_measures_the_strip_beside_the_field(self):
        heights = np.zeros((40, 40))
        heights[:, 31:] = 3
        self.assertAlmostEqual(meters_to_stand(heights, 1, WINDOW, FIELD, "east"), 6, delta=0.6)

    def test_knows_when_there_is_no_stand(self):
        self.assertIsNone(meters_to_stand(np.zeros((40, 40)), 1, WINDOW, FIELD, "west"))


if __name__ == "__main__":
    unittest.main()
