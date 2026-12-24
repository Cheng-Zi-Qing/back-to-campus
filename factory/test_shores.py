import unittest

import numpy as np
from shores import rock_mask, rounded_banks, rubble_mask, sand_mask, scatter_rocks, sloping_beach

PER_METER = 2
WATER = np.zeros((200, 200), bool)
WATER[:, 120:] = True
NOTHING = np.zeros((200, 200), bool)


def photo(rough_columns):
    colors = np.full((200, 200, 3), 140, "u1")
    noise = np.random.default_rng(1).integers(-60, 60, (200, 200, 1))
    colors[:, rough_columns] = (140 + noise)[:, rough_columns]
    return colors


class Rubble(unittest.TestCase):
    def layers(self, **changes):
        inland = np.clip(60 - np.arange(100), 0, None) * np.ones((100, 1))
        walk = NOTHING.copy()
        walk[:, 100:104] = True
        pale = np.full((200, 200, 3), (170, 160, 145), "u1")
        return {"water": WATER, "taken": walk, "planted": NOTHING, "colors": pale, "ground": inland * 0.4, **changes}

    def test_a_pale_slope_from_the_water_up_to_the_walk_is_rubble(self):
        rubble = rubble_mask(self.layers(), PER_METER)
        self.assertTrue(rubble[100, 106:119].all())
        self.assertFalse(rubble[:, :104].any())

    def test_flat_ground_grass_and_planting_are_not(self):
        grass = np.full((200, 200, 3), (120, 150, 100), "u1")
        for change in ({"ground": np.ones((100, 100))}, {"colors": grass}, {"planted": ~NOTHING}):
            self.assertFalse(rubble_mask(self.layers(**change), PER_METER).any())

    def test_a_grassy_fringe_at_the_waterline_is_covered(self):
        fringe = NOTHING.copy()
        fringe[:, 117:120] = True
        rubble = rubble_mask(self.layers(planted=fringe), PER_METER)
        self.assertTrue(rubble[100, 106:122].all())
        self.assertFalse(rubble[:, :104].any())

    def test_steep_ground_gets_more_stones_and_gentle_ground_keeps_its_own(self):
        rubble = rubble_mask(self.layers(), PER_METER)
        flat, steep = (scatter_rocks(rubble, (0, 0), PER_METER, "rubble", ground=np.arange(100) * fall * np.ones((100, 1))) for fall in (0, 1.7))
        self.assertEqual(flat, scatter_rocks(rubble, (0, 0), PER_METER, "rubble"))
        self.assertGreater(len(steep), 1.7 * len(flat))
        self.assertLess(len(steep), 2.3 * len(flat))

    def test_its_stones_are_smaller_and_closer_together(self):
        rubble = rubble_mask(self.layers(), PER_METER)
        small, large = (scatter_rocks(rubble, (0, 0), PER_METER, stones) for stones in ("rubble", "boulders"))
        self.assertGreater(len(small), 3 * len(large))
        self.assertLess(max(size for *_, size in small), min(size for *_, size in large))


class Rocks(unittest.TestCase):
    def layers(self, columns, **changes):
        return {"water": WATER, "taken": NOTHING, "planted": NOTHING, "colors": photo(columns), **changes}

    def test_a_rough_bare_strip_along_the_water_is_rock(self):
        rocks = rock_mask(self.layers(slice(98, 120)), PER_METER)
        self.assertTrue(rocks[100, 102:118].all())
        self.assertFalse(rocks[:, :90].any())

    def test_a_smooth_quay_is_not(self):
        self.assertFalse(rock_mask(self.layers(slice(0, 0)), PER_METER).any())

    def test_rough_ground_far_from_water_is_not(self):
        self.assertFalse(rock_mask(self.layers(slice(20, 50)), PER_METER).any())

    def test_every_stone_lies_on_rock(self):
        rocks = rock_mask(self.layers(slice(98, 120)), PER_METER)
        stones = scatter_rocks(rocks, (-50, -50), PER_METER)
        self.assertGreater(len(stones), 100)
        self.assertTrue(all(rocks[int((z + 50) * PER_METER + 1e-6), int((x + 50) * PER_METER + 1e-6)] for x, z, _ in stones if (x * 100) % 50 and (z * 100) % 50))


class Banks(unittest.TestCase):
    def setUp(self):
        rows, columns = np.mgrid[0:200, 0:200]
        self.water = columns > 100 + rows * 0.5
        self.ground = np.where(self.water, -0.1, 1.5)
        self.shaped = rounded_banks(self.ground, self.water, 0.0)

    def crossings(self, heights):
        return np.array([np.interp(0, -row[70:200], np.arange(70, 200)) for row in heights[40:140]])

    def test_the_waterline_runs_straight_across_the_cells(self):
        line = self.crossings(self.shaped)
        self.assertLess(np.abs(line - np.poly1d(np.polyfit(np.arange(100), line, 1))(np.arange(100))).max(), 0.15)

    def test_the_bank_has_no_cliff(self):
        self.assertLess(np.abs(np.diff(self.shaped[40:140], axis=1)).max(), 1.3)

    def test_land_away_from_the_water_is_left_alone(self):
        self.assertTrue((self.shaped[:, :90] == 1.5).all())

    def test_the_middle_stays_under_water(self):
        self.assertLess(self.shaped[20, 180], -2)


class Sand(unittest.TestCase):
    def test_a_beach_slips_under_the_water_without_a_step(self):
        ground = np.where(WATER, -2.4, 0.3)
        beach = NOTHING.copy()
        beach[:, 100:120] = True
        row = sloping_beach(ground, WATER, beach, 0.0)[100, 105:135]
        self.assertLess(np.abs(np.diff(row)).max(), 0.12)

    def test_no_puddles_are_left_on_the_sand(self):
        ground = np.where(WATER, -2.4, 0.3)
        ground[90:100, 104:112] = -0.8
        beach = NOTHING.copy()
        beach[:, 95:120] = True
        self.assertGreater(sloping_beach(ground, WATER, beach, 0.0)[90:100, 104:112].min(), 0)

    def test_ground_without_a_beach_is_left_alone(self):
        ground = np.where(WATER, -2.4, 0.3)
        self.assertIs(sloping_beach(ground, WATER, NOTHING, 0.0), ground)

    def test_a_beach_runs_down_into_the_water(self):
        beach = NOTHING.copy()
        beach[50:150, 80:112] = True
        sand = sand_mask(beach, WATER, NOTHING, PER_METER)
        self.assertTrue(sand[100, 80:130].all())
        self.assertFalse(sand[100, 160:].any())

    def test_no_beach_no_sand(self):
        self.assertFalse(sand_mask(NOTHING, WATER, NOTHING, PER_METER).any())


if __name__ == "__main__":
    unittest.main()
