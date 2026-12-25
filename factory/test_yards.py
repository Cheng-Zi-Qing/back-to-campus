import unittest

import numpy as np
from ground_kinds import YARD_ASPHALT, YARD_CONCRETE
from ground_plan import Canvas, mask_field
from yards import BARELY_CONCRETE, SLAB_LEVEL, drives_like_their_yards, pale_yards, surface_levels, unproven_yards, without_lone_scraps, without_unproven

SHAPE = (120, 120)


def box(top, left, bottom, right):
    mask = np.zeros(SHAPE, bool)
    mask[top:bottom, left:right] = True
    return mask


def layers(yard, *, firm=None, proof=None):
    firm = np.zeros(SHAPE, bool) if firm is None else firm
    return {"firm": firm, "grass": ~yard & ~firm, "proof": yard if proof is None else proof}


class UnprovenYardsTest(unittest.TestCase):
    def test_keeps_a_yard_seen_in_the_sun(self):
        yard = box(20, 20, 60, 60)
        self.assertLess(unproven_yards(yard, layers(yard)).sum(), 12)

    def test_gives_scraps_strips_and_shaded_guesses_back_to_the_grass(self):
        for yard, proof in ((box(20, 20, 27, 27), None), (box(20, 20, 24, 90), box(0, 0, 1, 1)), (box(20, 20, 60, 60), box(0, 0, 1, 1))):
            self.assertTrue(unproven_yards(yard, layers(yard, proof=proof))[yard].all())

    def test_keeps_a_narrow_path_seen_in_the_sun(self):
        path = box(20, 5, 24, 115)
        self.assertFalse(unproven_yards(path, layers(path)).any())

    def test_keeps_a_narrow_gap_between_two_halls(self):
        gap, halls = box(0, 50, 120, 54), box(0, 0, 120, 50) | box(0, 54, 120, 120)
        self.assertFalse(unproven_yards(gap, layers(gap, firm=halls)).any())

    def test_the_edge_moves_with_the_ground_that_is_dropped(self):
        scrap = box(20, 20, 27, 27)
        self.assertFalse((without_unproven(mask_field(scrap), scrap, layers(scrap)) > 0).any())


class LoneScrapsTest(unittest.TestCase):
    def test_clears_a_scrap_alone_but_not_one_beside_a_hall(self):
        alone, beside, hall = box(5, 5, 9, 9), box(60, 60, 64, 64), box(64, 40, 110, 110)
        kept = without_lone_scraps(np.where(alone | beside, 1.0, -1.0), hall) > 0
        self.assertFalse(kept[alone].any())
        self.assertTrue(kept[beside].all())


class DrivesTest(unittest.TestCase):
    def test_an_unmapped_drive_through_tar_is_tar_and_a_mapped_one_keeps_its_surface(self):
        drive = {"kind": "service", "surface": "concrete", "width": 4, "points": [[0, 30], [60, 30]]}
        lines, nothing = [drive, drive, {**drive, "kind": "residential"}], np.zeros(SHAPE, bool)
        surfaces = lambda pale, yard=~nothing: [line["surface"] for line in drives_like_their_yards(Canvas(0, 0, 60, 60), lines, [True, False, True], {"yard": yard, "pale": pale})]
        self.assertEqual(surfaces(nothing), ["asphalt", "concrete", "concrete"])
        self.assertEqual(surfaces(~nothing), ["concrete"] * 3)
        self.assertEqual(surfaces(nothing, yard=nothing), ["concrete"] * 3)


class SurfacesTest(unittest.TestCase):
    def test_a_whole_yard_is_one_material_by_what_the_sun_shows(self):
        bright, dark = box(0, 0, 120, 50), box(0, 70, 120, 120)
        light = np.where(bright, 75.0, 50.0)
        light[40:60, 10:30] = 40
        pale = pale_yards(bright | dark, light, np.ones(SHAPE, bool))
        self.assertTrue(pale[bright].all())
        self.assertFalse(pale[dark].any())

    def test_a_yard_in_the_shade_takes_after_the_nearest_one_seen(self):
        seen, shaded = box(0, 0, 120, 50), box(0, 60, 120, 120)
        self.assertTrue(pale_yards(seen | shaded, np.full(SHAPE, 75.0), seen)[shaded].all())

    def test_yards_take_the_ends_of_the_scale_and_roads_keep_theirs(self):
        road, yard, pale = box(0, 0, 120, 20), box(0, 40, 120, 120), box(0, 80, 120, 120)
        levels = surface_levels(np.zeros(SHAPE, "u1"), {"road": road, "yard": yard, "pale": pale, "slabs": box(0, 20, 120, 40)})
        self.assertEqual([levels[60, column] for column in (10, 30, 60, 100)], [0, SLAB_LEVEL, YARD_ASPHALT, YARD_CONCRETE])

    def test_a_yard_reaches_under_the_grass_and_leaves_the_road_alone(self):
        road, yard = box(0, 0, 120, 40), box(0, 40, 120, 80)
        nothing = np.zeros(SHAPE, bool)
        levels = surface_levels(np.full(SHAPE, 128, "u1"), {"road": road, "yard": yard, "pale": nothing, "slabs": nothing})
        self.assertEqual(levels[60, 38:43].tolist(), [128, 128, 0, 0, 0])
        bright = surface_levels(np.full(SHAPE, 195, "u1"), {"road": road, "yard": yard, "pale": nothing, "slabs": nothing})
        self.assertEqual(bright[60, 37:41].tolist(), [195, 195, BARELY_CONCRETE, 0])
        self.assertEqual(levels[60, 78:84].tolist(), [0, 0, 0, 0, 0, 128])


if __name__ == "__main__":
    unittest.main()
