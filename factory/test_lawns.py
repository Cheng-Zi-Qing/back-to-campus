import unittest
from types import SimpleNamespace

import numpy as np
from lawns import crowns_on, doubtful_lawns, ground_colors, judged_where_seen, straight_edges, without_doubtful, without_slivers

SITE = SimpleNamespace(west=0, north=0)
SHAPE = (80, 80)


def patch(rows, columns):
    field = np.zeros(SHAPE, bool)
    field[slice(*rows), slice(*columns)] = True
    return field


LAWN, CONCRETE, SHADED_CONCRETE, DRY_LAWN = (90, 120, 60), (190, 188, 180), (92, 94, 98), (170, 140, 95)
NOTHING = np.zeros(SHAPE, bool)


def aerial(ground, *patches):
    colors = np.full((*SHAPE, 3), ground, "u1")
    for mask, color in patches:
        colors[mask] = color
    return colors


def judged(colors, crowns=NOTHING):
    return judged_where_seen(**ground_colors(colors), crowns=crowns)


class JudgedWhereSeen(unittest.TestCase):
    def test_a_street_tree_over_a_sidewalk_leaves_no_grass_below_it(self):
        crowns = crowns_on(SITE, SHAPE, [{"x": 20, "z": 20, "crownRadius": 2.5}])
        self.assertFalse(judged(aerial(CONCRETE, (patch((36, 44), (36, 44)), LAWN)), crowns).any())

    def test_paving_in_the_shade_of_a_building_stays_paving(self):
        self.assertFalse(judged(aerial(CONCRETE, (patch((40, 60), (0, 80)), SHADED_CONCRETE))).any())

    def test_a_shadow_on_a_lawn_stays_lawn(self):
        self.assertTrue(judged(aerial(LAWN, (patch((30, 50), (30, 50)), SHADED_CONCRETE))).all())

    def test_dry_grass_is_grass(self):
        self.assertTrue(judged(aerial(DRY_LAWN)).all())

    def test_the_inside_of_a_wood_stays_planted(self):
        self.assertTrue(judged(aerial(CONCRETE), patch((10, 70), (10, 70)))[40, 40])


class DoubtfulLawns(unittest.TestCase):
    def test_grass_where_the_ground_in_sight_is_paving_is_reported(self):
        wrong, right = patch((10, 20), (10, 30)), patch((50, 60), (10, 30))
        [doubt] = doubtful_lawns(SITE, wrong | right, right, NOTHING)
        self.assertEqual((doubt.size, doubt.seen), (50, 0))
        self.assertTrue(5 <= doubt.x < 15 and 5 <= doubt.z < 10)

    def test_a_large_lawn_under_trees_is_left_alone(self):
        lawn = patch((0, 80), (0, 80))
        self.assertEqual(doubtful_lawns(SITE, lawn, ~lawn, NOTHING), [])


class CleanLawns(unittest.TestCase):
    def test_a_piece_the_aerial_speaks_against_goes_and_a_lawn_half_in_the_shade_stays(self):
        alone, lawn = patch((5, 15), (5, 40)), patch((40, 70), (10, 70))
        np.testing.assert_array_equal(without_doubtful(alone | lawn, patch((40, 55), (10, 70)), NOTHING), lawn)

    def test_a_wide_lawn_under_large_trees_stays_and_a_row_of_street_trees_does_not_make_one(self):
        lawn, row = patch((5, 27), (5, 50)), patch((50, 62), (5, 75))
        np.testing.assert_array_equal(without_doubtful(lawn | row, NOTHING, lawn | row), lawn)

    def test_a_sliver_goes_but_a_verge_and_grass_along_a_wall_stay(self):
        sliver, verge, wall = patch((10, 12), (5, 75)), patch((30, 36), (5, 75)), patch((60, 80), (0, 80))
        along_the_wall = patch((58, 60), (0, 80))
        kept = without_slivers(sliver | verge | along_the_wall, wall)
        self.assertFalse(kept[sliver].any())
        self.assertTrue(kept[33, 10:70].all() and kept[along_the_wall].mean() > 0.95)

    def test_a_wavy_edge_becomes_straight_and_a_hole_stays_a_hole(self):
        rows, columns = np.indices(SHAPE)
        wavy = rows > 40 + np.sin(columns / 4)
        wavy &= ~patch((55, 70), (30, 50))
        straight = straight_edges(wavy)
        edge = straight.argmax(axis=0)[5:75]
        self.assertLessEqual(np.ptp(edge), 2)
        self.assertFalse(straight[58:67, 34:46].any())
        self.assertTrue(straight[75, 5:75].all())


if __name__ == "__main__":
    unittest.main()
