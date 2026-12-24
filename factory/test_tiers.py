import unittest

import numpy as np

from tiers import find_tiers, follow_ring, lowest_level, outline, snap_to_ring, without_spikes


def hall(size=60):
    inside = np.zeros((size + 4, size + 4), bool)
    inside[2:-2, 2:-2] = True
    return inside, np.where(inside, 6.0, 0.0)


class FindTiers(unittest.TestCase):
    def test_a_tower_on_a_podium_is_a_box_with_four_corners(self):
        inside, heights = hall()
        heights[20:40, 10:50] = 25
        tiers = find_tiers(heights, inside, 6.0)
        self.assertEqual([(len(t["ring"]), t["base"], t["top"]) for t in tiers], [(4, 6.0, 25.0)])

    def test_a_penthouse_stands_on_the_tower(self):
        inside, heights = hall()
        heights[15:45, 10:50] = 25
        heights[25:35, 20:32] = 30
        self.assertEqual([(t["base"], t["top"]) for t in find_tiers(heights, inside, 6.0)], [(6.0, 25.0), (25.0, 30.0)])

    def test_a_pitched_roof_is_not_a_tower(self):
        inside, heights = hall(30)
        rows = np.arange(heights.shape[0])
        ridge = 6 + 0.6 * np.minimum(rows - 2, heights.shape[0] - 3 - rows)
        self.assertEqual(find_tiers(np.where(inside, ridge[:, None], 0), inside, 6.0), [])

    def test_a_block_that_climbs_in_two_steps_becomes_two_tiers(self):
        inside, heights = hall()
        heights[10:54, 10:54] = 10
        heights[14:50, 14:50] = 14
        self.assertEqual([(t["base"], t["top"]) for t in find_tiers(heights, inside, 6.0)], [(6.0, 10.0), (10.0, 14.0)])

    def test_a_flat_roof_has_no_tiers(self):
        inside, heights = hall()
        self.assertEqual(find_tiers(heights, inside, 6.0), [])


class HillsideHall(unittest.TestCase):
    def stepped(self):
        inside, heights = hall()
        heights[2:-2, 2:22] = -0.4
        heights[2:-2, 22:42] = 5
        heights[2:-2, 42:62] = 11
        return inside, heights

    def test_the_lowest_wing_sets_the_base(self):
        inside, heights = self.stepped()
        self.assertAlmostEqual(lowest_level(heights, inside, 11), -0.4)

    def test_each_wing_keeps_its_own_height(self):
        inside, heights = self.stepped()
        self.assertEqual([(t["base"], t["top"]) for t in find_tiers(heights, inside, -0.4)], [(-0.4, 5.0), (5.0, 11.0)])

    def test_a_small_porch_does_not_set_the_base(self):
        inside, heights = hall()
        heights[2:7, 2:7] = 1
        self.assertEqual(lowest_level(heights, inside, 6.0), 6.0)

    def test_a_wing_wall_near_the_outline_moves_onto_it(self):
        ring = [(0, 0), (60, 0), (60, 60), (0, 60)]
        self.assertEqual(snap_to_ring([(41, 1), (59, 1), (61, 59), (41, 60)], ring), [(41, 0), (60, 0), (60, 60), (41, 60)])


class Spikes(unittest.TestCase):
    def test_a_wall_that_runs_out_and_back_is_removed(self):
        self.assertEqual(without_spikes([(0, 0), (9, 0), (9, 5), (9, 0), (9, 9), (0, 9)]), [(0, 0), (9, 0), (9, 9), (0, 9)])


class Outline(unittest.TestCase):
    def test_an_l_shape_is_traced_once_around(self):
        mask = np.zeros((6, 6), bool)
        mask[0:6, 0:2] = True
        mask[4:6, 0:6] = True
        self.assertEqual(len(outline(mask)), 24)


class FollowRingTest(unittest.TestCase):
    RING = [(0, 0), (30, 0), (30, 20), (20, 20), (20, 21), (10, 21), (10, 20), (0, 20)]

    def test_a_part_beside_the_outer_wall_takes_over_its_bay(self):
        found = follow_ring([(0, 10), (30, 10), (30, 20), (0, 20)], self.RING)
        self.assertEqual(found, [(0, 10), (30, 10), (30, 20), (20, 20), (20, 21), (10, 21), (10, 20), (0, 20)])

    def test_a_part_inside_the_building_stays_as_it_is(self):
        part = [(5, 5), (15, 5), (15, 12), (5, 12)]
        self.assertEqual(follow_ring(part, self.RING), part)


if __name__ == "__main__":
    unittest.main()
