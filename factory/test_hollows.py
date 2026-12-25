import unittest

import numpy as np
from hollows import closed_shapes, found_in

FLAT = np.zeros((60, 60), "f4")
PAVED = np.ones((60, 60), bool)
NO_BUILDINGS = np.zeros((60, 60), bool)


def with_patch(height, rows=(25, 31), columns=(25, 31)):
    ground = FLAT.copy()
    ground[slice(*rows), slice(*columns)] = height
    return ground


class HollowsTest(unittest.TestCase):
    def test_flat_paving_has_no_fault(self):
        self.assertEqual(found_in(FLAT, PAVED, NO_BUILDINGS), [])

    def test_a_pit_in_paving_is_found_with_its_depth_and_place(self):
        [pit] = found_in(with_patch(-1.2), PAVED, NO_BUILDINGS)
        self.assertEqual(pit.kind, "pit")
        self.assertAlmostEqual(pit.deep, 1.2, places=1)
        self.assertTrue(25 <= pit.column <= 30 and 25 <= pit.row <= 30)

    def test_a_hump_in_paving_is_found(self):
        [hump] = found_in(with_patch(0.9), PAVED, NO_BUILDINGS)
        self.assertEqual(hump.kind, "hump")

    def test_a_ramp_that_runs_down_to_a_building_is_no_pit(self):
        buildings = NO_BUILDINGS.copy()
        buildings[25:31, 31:40] = True
        self.assertEqual(found_in(with_patch(-1.2), PAVED, buildings), [])

    def test_a_dip_in_a_lawn_is_not_reported(self):
        self.assertEqual(found_in(with_patch(-1.2), ~PAVED, NO_BUILDINGS), [])

    def test_a_long_slope_is_neither(self):
        slope = np.tile(np.linspace(0, 6, 60, dtype="f4"), (60, 1))
        pits, humps = closed_shapes(slope, NO_BUILDINGS)
        self.assertFalse(pits.any() or humps.any())


if __name__ == "__main__":
    unittest.main()
