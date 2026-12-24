import unittest

import numpy as np
from survey import crafted_buildings, is_open_water, looks_evergreen, measured_width, painted_stalls, plain_kinds, under_stands, with_measured_streets, with_usual_surface


class GroundUnderStands(unittest.TestCase):
    def test_ground_stays_below_the_seats(self):
        ground = np.array([[8.0, 8.0, 8.0]])
        lowered = under_stands(ground, np.array([[2.0, 20.0, np.nan]]), np.array([[True, True, True]]))
        self.assertLess(lowered[0, 0], 1.5)
        self.assertEqual(lowered[0, 1:].tolist(), [8.0, 8.0])

    def test_ground_outside_the_stands_is_untouched(self):
        ground = np.array([[8.0]])
        self.assertEqual(under_stands(ground, np.array([[2.0]]), np.array([[False]])).tolist(), [[8.0]])


class PlainKinds(unittest.TestCase):
    def test_a_scan_that_sorts_trees_and_roofs_reads_like_one_that_does_not(self):
        self.assertEqual(plain_kinds(np.array([1, 2, 3, 4, 5, 6, 7, 9, 17])).tolist(), [1, 2, 1, 1, 1, 1, 7, 9, 17])


class LooksEvergreen(unittest.TestCase):
    ground, low, top = [0.0] * 5, [4.0] * 30, [18.0] * 65

    def test_a_leafy_broadleaf_is_not_taken_for_a_spruce(self):
        crown = np.array(self.ground + self.low + self.top)
        self.assertFalse(looks_evergreen(crown, 20, is_leafy=True))
        self.assertTrue(looks_evergreen(crown, 20, is_leafy=False))

    def test_a_cone_with_branches_down_low_is_evergreen_in_any_season(self):
        cone = np.array(self.ground + [4.0] * 60 + [18.0] * 30)
        self.assertTrue(looks_evergreen(cone, 20, is_leafy=True))

    def test_a_crown_that_lets_light_through_never_is(self):
        self.assertFalse(looks_evergreen(np.array([0.0] * 40 + [4.0] * 60), 20, is_leafy=False))


class OpenWater(unittest.TestCase):
    shore = [(0, 0), (9, 0), (9, 9), (0, 0)]

    def test_a_lake_is_open_water_just_like_a_river(self):
        self.assertTrue(is_open_water({"water": "river"}, self.shore))
        self.assertTrue(is_open_water({"water": "lake"}, self.shore))

    def test_ponds_and_shores_that_do_not_close_are_left_alone(self):
        self.assertFalse(is_open_water({"water": "pond"}, self.shore))
        self.assertFalse(is_open_water({"water": "lake"}, self.shore[:3]))


class CraftedBuildings(unittest.TestCase):
    def test_a_place_made_of_several_buildings_claims_all_of_them(self):
        places = [{"detail": "crafted", "osm": {"id": 1}, "madeOf": [2, 3]}, {"detail": "crafted", "osm": {"id": 4}}, {"detail": "measured", "osm": {"id": 5}}, {"detail": "crafted"}]
        self.assertEqual(crafted_buildings(places), {1, 2, 3, 4})


class StepWidthTest(unittest.TestCase):
    def test_a_photographed_flight_is_as_wide_as_measured_and_others_are_left_alone(self):
        flights = [{"at": [10, 10], "width": 7.8}]
        self.assertEqual(measured_width({"kind": "steps", "points": [[9, 9], [12, 12]]}, flights), 7.8)
        self.assertIsNone(measured_width({"kind": "steps", "points": [[40, 9], [42, 12]]}, flights))
        self.assertIsNone(measured_width({"kind": "footway", "points": [[9, 9], [12, 12]]}, flights))


class MeasuredStreets(unittest.TestCase):
    elements = [{"type": "way", "id": 7, "tags": {"highway": "service", "name": "Mall"}}, {"type": "way", "id": 8, "tags": {"highway": "service"}}, {"type": "node", "id": 7}]

    def test_a_street_seen_in_a_photo_overrides_the_public_map_and_others_are_left_alone(self):
        fixed = with_measured_streets(self.elements, [{"way": 7, "tags": {"highway": "residential", "surface": "concrete"}, "evidence": "photo"}])
        self.assertEqual(fixed[0]["tags"], {"highway": "residential", "surface": "concrete", "name": "Mall"})
        self.assertEqual(fixed[1:], self.elements[1:])
        self.assertEqual(self.elements[0]["tags"]["highway"], "service")

    def test_a_fix_for_a_street_that_is_not_on_the_map_is_refused(self):
        with self.assertRaisesRegex(ValueError, "99"):
            with_measured_streets(self.elements, [{"way": 99, "tags": {}, "evidence": "photo"}])


class UsualRoadSurface(unittest.TestCase):
    usual = {"surface": "concrete", "evidence": "Street View"}

    def test_a_road_without_a_surface_gets_the_one_seen_all_over_the_campus(self):
        road = {"type": "way", "id": 1, "tags": {"highway": "tertiary"}}
        self.assertEqual(with_usual_surface([road], self.usual)[0]["tags"], {"highway": "tertiary", "surface": "concrete"})
        self.assertNotIn("surface", road["tags"])

    def test_what_the_map_says_and_what_is_not_a_road_stay(self):
        kept = [{"type": "way", "id": 1, "tags": {"highway": "tertiary", "surface": "asphalt"}}, {"type": "way", "id": 2, "tags": {"highway": "footway"}}, {"type": "way", "id": 3}, {"type": "node", "id": 4}]
        self.assertEqual(with_usual_surface(kept, self.usual), kept)

    def test_a_school_that_did_not_look_keeps_the_public_map(self):
        roads = [{"type": "way", "id": 1, "tags": {"highway": "service"}}]
        self.assertEqual(with_usual_surface(roads, None), roads)


class PaintedStalls(unittest.TestCase):
    def test_a_row_seen_in_a_photo_is_published_without_its_evidence(self):
        row = {"start": [1, 2], "step": [2.4, 0], "depth": [0, 4], "stalls": 1}
        self.assertEqual(painted_stalls([{**row, "evidence": "photo"}]), [row])
