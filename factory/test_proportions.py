import unittest

import numpy as np

from building_scan import Window
from proportions import false_gaps, hollows, meters_to_stand, returns_at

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


class MetersToStand(unittest.TestCase):
    def test_measures_the_strip_beside_the_field(self):
        heights = np.zeros((40, 40))
        heights[:, 31:] = 3
        self.assertAlmostEqual(meters_to_stand(heights, 1, WINDOW, FIELD, "east"), 6, delta=0.6)

    def test_knows_when_there_is_no_stand(self):
        self.assertIsNone(meters_to_stand(np.zeros((40, 40)), 1, WINDOW, FIELD, "west"))


if __name__ == "__main__":
    unittest.main()
