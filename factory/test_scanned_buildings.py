import math
import unittest
from types import SimpleNamespace

import numpy as np
from scanned_buildings import area_of, missing_buildings, turned

SITE = SimpleNamespace(west=0, north=0, width=100, depth=100)
NOTHING = np.zeros((200, 200), bool)


def roof(left, top, right, bottom):
    x, z = np.meshgrid(np.arange(left + 0.15, right, 0.3), np.arange(top + 0.15, bottom, 0.3))
    return np.c_[x.ravel(), z.ravel()]


class MissingBuildings(unittest.TestCase):
    def test_houses_joined_by_a_porch_are_two_houses(self):
        spots = np.r_[roof(20, 20, 30, 34), roof(30, 25, 33, 28), roof(33, 20, 43, 34)]
        self.assertEqual(len(missing_buildings(SITE, spots, NOTHING)), 2)

    def test_a_roof_nobody_mapped_becomes_a_rectangle(self):
        ((_, tags, ring),) = missing_buildings(SITE, roof(20, 30, 30, 44), NOTHING)
        self.assertEqual(tags, {"building": "yes"})
        self.assertEqual((len(ring), ring[0]), (5, ring[-1]))
        self.assertAlmostEqual(area_of(ring[:-1]), 140, delta=15)

    def test_a_turned_house_keeps_its_direction(self):
        spots = turned(roof(-5, -8, 5, 8), math.radians(-30)) + 50
        ((_, _, ring),) = missing_buildings(SITE, spots, NOTHING)
        self.assertAlmostEqual(area_of(ring[:-1]), 160, delta=20)
        (ax, az), (bx, bz) = ring[:2]
        self.assertAlmostEqual(math.degrees(math.atan2(bz - az, bx - ax)) % 90, 30, delta=4)

    def test_a_wing_gives_an_l_shape(self):
        ((_, _, ring),) = missing_buildings(SITE, np.r_[roof(20, 20, 30, 50), roof(30, 40, 45, 50)], NOTHING)
        self.assertEqual(len(ring) - 1, 6)
        self.assertAlmostEqual(area_of(ring[:-1]), 450, delta=30)

    def test_mapped_buildings_and_small_scraps_are_left_out(self):
        mapped = NOTHING.copy()
        mapped[60:88, 40:60] = True
        self.assertEqual(missing_buildings(SITE, np.r_[roof(20, 30, 30, 44), roof(70, 70, 73, 73)], mapped), [])


if __name__ == "__main__":
    unittest.main()
