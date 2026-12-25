import unittest
from types import SimpleNamespace

import numpy as np
from find_walls import drops_without_a_wall, looked_at, traced_level
from retaining import with_retaining_walls

SITE = SimpleNamespace(west=0, north=0)
WALL = {"path": [[10, 2], [10, 28]], "look": "stone"}


def smeared_step():
    return np.tile(np.interp(np.arange(20) + 0.5, [9.4, 10.6], [0, 3]), (30, 1))


class RetainingWalls(unittest.TestCase):
    def test_a_smeared_step_becomes_level_ground_on_both_sides(self):
        ground, [wall] = with_retaining_walls(SITE, smeared_step(), [WALL])
        self.assertTrue((ground[4:26, :11] == 0).all())
        self.assertTrue((ground[4:26, 12:] == 3).all())
        self.assertEqual({(foot, top) for _, foot, top, *_ in wall["stations"]}, {(0.0, 3.0)})

    def test_a_bank_behind_the_wall_is_followed_down_to_its_top(self):
        bank = smeared_step() + np.maximum(np.arange(20) + 0.5 - 10, 0) * 0.5
        ground, [wall] = with_retaining_walls(SITE, bank, [WALL])
        self.assertTrue(all(abs(top - 3) < 0.05 and abs(slope - 0.5) < 0.05 for _, _, top, _, slope, _ in wall["stations"]))
        self.assertTrue(np.allclose(ground[4:26, 12:], bank[4:26, 12:], atol=0.05))

    def test_a_step_smeared_widely_under_trees_is_cut_when_the_wall_says_how_wide(self):
        wide = np.tile(np.interp(np.arange(20) + 0.5, [7, 13], [0, 3]), (30, 1))
        ground, [wall] = with_retaining_walls(SITE, wide, [{**WALL, "spread": 3.5}])
        self.assertTrue((ground[4:26, :11] == 0).all())
        self.assertEqual({(foot, top) for _, foot, top, *_ in wall["stations"]}, {(0.0, 3.0)})

    def test_the_high_side_is_on_the_left_whichever_way_the_path_was_written(self):
        stations = [with_retaining_walls(SITE, smeared_step(), [{**WALL, "path": path}])[1][0]["stations"] for path in (WALL["path"], WALL["path"][::-1])]
        self.assertEqual(*stations)

    def test_ground_past_the_ends_stays(self):
        ground, _ = with_retaining_walls(SITE, smeared_step(), [{**WALL, "path": [[10, 10], [10, 20]]}])
        self.assertTrue((ground[:9] == smeared_step()[:9]).all())


class FindingWalls(unittest.TestCase):
    def test_a_long_sudden_drop_is_reported_until_the_school_file_names_the_wall(self):
        nothing = np.zeros((30, 20), bool)
        [drop] = drops_without_a_wall(SITE, smeared_step(), nothing, [])
        self.assertAlmostEqual(drop.rise, 3, delta=0.3)
        self.assertEqual(drops_without_a_wall(SITE, smeared_step(), nothing, [WALL["path"]]), [])

    def test_a_bank_that_was_looked_at_is_not_reported_again(self):
        seen = looked_at(SITE, (30, 20), [{"west": 5, "east": 15, "north": 0, "south": 30, "reason": "wooded bank"}])
        self.assertEqual(drops_without_a_wall(SITE, smeared_step(), seen, []), [])

    def test_a_gentle_slope_is_not_a_wall(self):
        slope = np.tile(np.arange(20) * 0.6, (30, 1))
        self.assertEqual(drops_without_a_wall(SITE, slope, np.zeros((30, 20), bool), []), [])

    def test_the_line_of_a_wall_follows_one_height(self):
        path = traced_level(SITE, smeared_step(), (2, 2, 18, 28), 1.5)
        self.assertTrue(all(abs(x - 10) < 0.1 for x, _ in path))
        self.assertGreater(abs(path[0][1] - path[-1][1]), 23)


if __name__ == "__main__":
    unittest.main()
