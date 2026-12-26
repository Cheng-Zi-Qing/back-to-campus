import unittest

import numpy as np
from dry_walks import DRY, raised_walks
from ground_plan import Canvas

CANVAS = Canvas(0, 0, 40, 40)
WATER = -5.0


def walk(points, **values):
    return {"kind": "footway", "width": 3, "bridge": False, "tunnel": False, "points": points, **values}


class DryWalks(unittest.TestCase):
    def test_a_walk_at_the_shore_comes_out_of_the_water(self):
        ground = raised_walks(np.full((40, 40), -5.5), [walk([(5, 20), (35, 20)])], CANVAS, WATER)
        self.assertGreaterEqual(ground[19:21, 10:30].min(), WATER + DRY - 0.01)
        self.assertEqual(ground[2, 20], -5.5)

    def test_a_drive_at_the_shore_comes_out_of_the_water_too(self):
        ground = raised_walks(np.full((40, 40), -5.5), [walk([(5, 20), (35, 20)], kind="service")], CANVAS, WATER)
        self.assertGreaterEqual(ground[19:21, 10:30].min(), WATER + DRY - 0.01)

    def test_high_ground_stays_as_it_was_measured(self):
        ground = np.full((40, 40), -2.0)
        np.testing.assert_array_equal(raised_walks(ground, [walk([(5, 20), (35, 20)])], CANVAS, WATER), ground)

    def test_a_bridge_or_a_ford_far_below_raises_nothing(self):
        deep = np.full((40, 40), -9.0)
        np.testing.assert_array_equal(raised_walks(deep, [walk([(5, 20), (35, 20)])], CANVAS, WATER), deep)
        shallow = np.full((40, 40), -5.5)
        np.testing.assert_array_equal(raised_walks(shallow, [walk([(5, 20), (35, 20)], bridge=True)], CANVAS, WATER), shallow)

    def test_the_bank_beside_the_walk_slopes_without_a_step(self):
        ground = raised_walks(np.full((40, 40), -5.5), [walk([(5, 20), (35, 20)])], CANVAS, WATER)
        self.assertLess(np.abs(np.diff(ground[:, 20])).max(), 0.6)


if __name__ == "__main__":
    unittest.main()
