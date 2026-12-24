import unittest

import numpy as np
from ground_plan import PER_METER, Canvas
from quays import quay_lines

SIDE = 80
CANVAS = Canvas(0, 0, SIDE, SIDE)
WATER = np.zeros((SIDE, SIDE), bool)
WATER[:, 50:] = True


def layers(**changes):
    fine = (SIDE * PER_METER, SIDE * PER_METER)
    return {"water": WATER, "ground": np.where(WATER, -2, 3.0), "paved": np.ones(fine, bool), "colors": np.full((*fine, 3), 150, "u1"), "bridges": np.zeros(fine, bool), **changes}


class Quays(unittest.TestCase):
    def test_a_high_paved_shore_gets_a_wall(self):
        [wall] = quay_lines(CANVAS, layers(), 0.0)
        self.assertGreater(abs(wall[0][2] - wall[-1][2]), 70)
        self.assertTrue(all(abs(x - 50) < 0.6 and top == 3.0 for x, top, _ in wall))

    def test_grass_boulders_and_bridges_do_not(self):
        fine = layers()["paved"].shape
        boulders = np.random.default_rng(1).integers(40, 230, (*fine, 1), "u1").repeat(3, 2)
        for change in ({"paved": np.zeros(fine, bool)}, {"colors": boulders}, {"bridges": np.ones(fine, bool)}):
            self.assertEqual(quay_lines(CANVAS, layers(**change), 0.0), [])

    def test_a_bank_that_keeps_climbing_is_a_slope(self):
        inland = np.clip(50 - np.arange(SIDE), 0, None) * np.ones((SIDE, 1))
        self.assertEqual(quay_lines(CANVAS, layers(ground=np.where(WATER, -2, 2 + inland * 0.4)), 0.0), [])

    def test_a_steep_bank_of_rubble_is_a_slope(self):
        inland = np.clip(50 - np.arange(SIDE), 0, None) * np.ones((SIDE, 1))
        self.assertEqual(quay_lines(CANVAS, layers(ground=np.where(WATER, -2, np.minimum(4, 1 + inland))), 0.0), [])

    def test_a_short_break_is_closed(self):
        paved = layers()["paved"].copy()
        paved[39 * PER_METER:43 * PER_METER] = False
        self.assertEqual(len(quay_lines(CANVAS, layers(paved=paved), 0.0)), 1)

    def test_a_low_shore_needs_no_wall(self):
        self.assertEqual(quay_lines(CANVAS, layers(ground=np.where(WATER, -2, 0.4)), 0.0), [])


if __name__ == "__main__":
    unittest.main()
