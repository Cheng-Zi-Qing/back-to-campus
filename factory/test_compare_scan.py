import unittest

import numpy as np

from building_scan import Window
from compare_scan import EXTRA, MISSING, differences, explained, is_river_level, solid_tops

WINDOW = Window(west=0, east=30, north=0, south=30)


def points(west, east, north, south, y, kind, roughness=0.0):
    spots = np.arange(0.25, 30, 0.5)
    x, z = (grid.ravel() for grid in np.meshgrid(spots, spots))
    inside = (x > west) & (x < east) & (z > north) & (z < south)
    heights = y + roughness * np.random.default_rng(1).normal(size=inside.sum())
    return np.c_[x[inside], heights, z[inside], np.full(inside.sum(), kind)]


def flat_model(height=0.0):
    return np.full((60, 60), height)


class CompareScan(unittest.TestCase):
    ground = points(0, 30, 0, 30, 0, 2)

    def found(self, cloud, model):
        return differences(solid_tops(cloud, WINDOW), model, 2, WINDOW)

    def test_a_terrace_that_was_never_modelled_is_missing(self):
        cloud = np.r_[self.ground, points(5, 15, 5, 15, 3, 1)]
        [only] = self.found(cloud, flat_model())
        self.assertEqual((only.kind, only.scanned, only.modelled), (MISSING, 3.0, 0.0))
        self.assertTrue(5 < only.x < 15 and 5 < only.z < 15)

    def test_a_modelled_block_the_scan_does_not_know_is_extra(self):
        model = flat_model()
        model[10:30, 10:30] = 4
        self.assertEqual([difference.kind for difference in self.found(self.ground, model)], [EXTRA])

    def test_a_strip_along_a_wall_is_told_apart_from_a_block(self):
        strip = np.r_[self.ground, points(5, 25, 5, 7, 3, 2)]
        knotted = np.r_[strip, points(5, 9, 5, 9, 3, 2)]
        block = np.r_[self.ground, points(5, 15, 5, 15, 3, 2)]
        self.assertEqual([self.found(cloud, flat_model())[0].is_thin for cloud in (strip, knotted, block)], [True, True, False])

    def test_the_edge_of_a_roof_where_the_ground_is_also_seen_is_not_called_ground(self):
        wall = np.vstack([points(5, 10, 5, 25, height, 1) for height in (3, 6, 9)])
        model = flat_model()
        model[10:50, 10:20] = 9
        self.assertEqual(self.found(np.r_[self.ground, wall], model), [])
        self.assertEqual([one.kind for one in self.found(self.ground, model)], [EXTRA])

    def test_tree_crowns_and_single_poles_are_left_out(self):
        cloud = np.r_[self.ground, points(5, 15, 5, 15, 6, 1, roughness=1.5), points(20, 21, 20, 21, 5, 1)]
        self.assertEqual(self.found(cloud, flat_model()), [])

    def test_a_wall_half_a_meter_off_is_not_a_fault(self):
        cloud = np.r_[points(0, 15, 0, 30, 0, 2), points(15, 30, 0, 30, 8, 6)]
        model = flat_model()
        model[:, 31:] = 8
        self.assertEqual(self.found(cloud, model), [])

    def test_a_river_that_stood_lower_on_the_day_of_the_scan_is_no_fault(self):
        [only] = self.found(points(0, 30, 0, 30, -20, 2), flat_model(-17.5))
        self.assertTrue(is_river_level(only, -17.54))
        self.assertFalse(is_river_level(only, -14.0))

    def test_a_known_difference_carries_its_reason(self):
        [only] = self.found(np.r_[self.ground, points(5, 15, 5, 15, 3, 1)], flat_model())
        exceptions = [{"west": 0, "east": 20, "north": 0, "south": 20, "reason": "scaffold on the day of the scan"}]
        self.assertEqual(explained(only, exceptions), "scaffold on the day of the scan")
        self.assertIsNone(explained(only, []))


if __name__ == "__main__":
    unittest.main()
