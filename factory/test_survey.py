import unittest

import numpy as np
from survey import beside_line, brick_patterns, bridge_looks, crafted_buildings, is_open_water, looks_evergreen, measured_width, open_walkways, painted_stalls, paved_rings, placed_by_hand, plain_kinds, poured_lots, river_points, tarred_part, under_stands, unmarked_deck_heights, with_measured_paths, with_measured_streets, with_shared_ends, with_usual_surface


class PavedAreaTest(unittest.TestCase):
    def test_an_area_is_concrete_unless_it_says_asphalt(self):
        school = {"pavedAreas": [{"ring": "court"}, {"ring": "yard", "surface": "asphalt"}]}
        self.assertEqual((paved_rings(school, "concrete"), paved_rings(school, "asphalt")), (["court"], ["yard"]))
        self.assertEqual(paved_rings({}, "asphalt"), [])


class ConcreteParkingLot(unittest.TestCase):
    def test_a_lot_is_tarred_unless_its_surface_says_concrete(self):
        lot = {"amenity": "parking"}
        features = [(1, lot, "tar"), (2, {**lot, "surface": "concrete"}, "pale"), (3, {**lot, "surface": "asphalt"}, "black"), (4, {"surface": "concrete"}, "road")]
        self.assertEqual(poured_lots(features), ["pale"])

    def test_tar_stops_at_a_concrete_lot_but_stays_where_a_school_asks_for_it(self):
        lots, poured, asked = np.array([3.0, 3.0, 3.0, -2.0]), np.array([-4.0, 2.0, 2.0, -4.0]), np.array([-4.0, -4.0, 1.0, -4.0])
        self.assertEqual((tarred_part(lots, poured, asked) > 0).tolist(), [True, False, True, False])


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

    def test_an_added_building_keeps_its_number_when_walks_are_added_before_it(self):
        tower = {"tags": {"building": "roof"}, "path": [[5, 0], [6, 3], [4, 3], [5, 0]], "evidence": "photo"}
        walk = {"tags": {"highway": "footway"}, "path": [[5, 0], [6, 3]], "evidence": "photo"}
        alone = with_measured_paths([], [], [tower])[0][0]
        self.assertEqual(alone, with_measured_paths([], [], [walk, tower])[1][0])
        self.assertLess(alone, 0)

    def test_a_walk_seen_in_a_photo_is_moved_and_a_missing_one_is_added(self):
        features = [(7, {"highway": "steps"}, [(0, 0), (9, 0)]), (8, {"highway": "footway"}, [(1, 1), (2, 2)])]
        walks = with_measured_paths(features, [{"way": 7, "path": [[0, 0], [5, 0]], "evidence": "photo"}], [{"tags": {"highway": "footway"}, "path": [[5, 0], [6, 3]], "evidence": "photo"}])
        self.assertEqual(walks[0][2], [(0, 0), (5, 0)])
        self.assertEqual(walks[1], features[1])
        self.assertEqual(walks[2][1:], ({"highway": "footway"}, [(5, 0), (6, 3)]))

    def test_a_fix_for_a_street_that_is_not_on_the_map_is_refused(self):
        with self.assertRaisesRegex(ValueError, "99"):
            with_measured_streets(self.elements, [{"way": 99, "tags": {}, "evidence": "photo"}])

    def test_refuses_a_way_that_is_corrected_twice_since_the_later_entry_would_hide_the_earlier(self):
        with self.assertRaisesRegex(ValueError, "more than once.*7"):
            with_measured_streets(self.elements, [{"way": 7, "path": [[0, 0], [5, 0]], "evidence": "lawn"}, {"way": 7, "path": [[0, 0], [9, 0]], "evidence": "yard"}])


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

    def test_the_look_of_a_row_is_published_with_it(self):
        row = {"start": [1, 2], "step": [0, -8], "depth": [2.4, 0], "stalls": 1, "look": "accessible"}
        self.assertEqual(painted_stalls([{**row, "evidence": "photo"}]), [row])


class BrickPatterns(unittest.TestCase):
    def test_a_pattern_is_published_without_its_evidence(self):
        layers = [{"ring": [[0, 0], [1, 0], [1, 1]], "color": "red"}]
        school = {"brickPatterns": {"colors": {"red": "#a05050"}, "areas": [{"evidence": "aerial", "layers": layers}]}}
        self.assertEqual(brick_patterns(school), {"brickPatterns": {"colors": {"red": "#a05050"}, "areas": [{"layers": layers}]}})

    def test_a_school_without_patterns_publishes_none(self):
        self.assertEqual(brick_patterns({}), {})


class BridgeLooksTest(unittest.TestCase):
    row = {"way": 7, "look": {"arches": 3}, "evidence": "seen"}

    def test_a_bridge_carries_its_look_without_the_evidence(self):
        self.assertEqual(bridge_looks([self.row], [(7, {"bridge": "yes"}, [])]), {7: {"bridgeLook": {"arches": 3}}})

    def test_a_look_for_something_that_is_no_bridge_is_refused(self):
        with self.assertRaises(RuntimeError):
            bridge_looks([self.row], [(7, {"highway": "footway"}, [])])


class UnmarkedDecks(unittest.TestCase):
    line = [[0, 0], [8, 0]]

    def test_a_flat_layer_under_leaves_is_the_deck(self):
        x = np.linspace(-1, 9, 200)
        deck = np.c_[x, np.full(200, 6.0), np.zeros(200), np.ones(200)]
        leaves = np.c_[x[::4], np.linspace(8, 14, 50), np.zeros(50), np.ones(50)]
        self.assertEqual([y for _, y, _ in unmarked_deck_heights(self.line, np.r_[deck, leaves])], [6.0, 6.0, 6.0])

    def test_a_roof_or_a_link_into_a_building_is_no_open_walkway(self):
        hall = [[10, -5], [20, -5], [20, 5], [10, 5]]
        in_the_open, into_the_hall = [[0, 6, 0], [4, 6.2, 0], [8, None, 0]], [[0, 6, 9], [4, 6.2, 0], [9, 6, 0]]
        roof_edge = [[0, 18, 0], [4, 7, 0], [8, 7, 0]]
        self.assertEqual(open_walkways([in_the_open, into_the_hall, roof_edge], [hall]), {0})

    def test_the_last_piece_of_a_footbridge_may_reach_a_door(self):
        hall = [[10, -5], [20, -5], [20, 5], [10, 5]]
        ramp, to_the_door = [[0, 3, 0], [4, 4, 0]], [[4, 4.1, 0], [9, 4, 0]]
        self.assertEqual(open_walkways([ramp, to_the_door], [hall]), {0, 1})

    def test_two_bridges_that_share_an_end_share_its_height(self):
        ramp, bridge = {"deck": [[0, -12, 0], [4, None, 0], [8, None, 0]]}, {"deck": [[8, -9, 0], [12, -8, 0]]}
        self.assertEqual(with_shared_ends([ramp, bridge]), [{"deck": [[0, -12, 0], [4, None, 0], [8, -9, 0]]}, bridge])

    def test_leaves_alone_are_no_deck(self):
        x = np.linspace(-1, 9, 200)
        leaves = np.c_[x, 5 + np.arange(200) % 20 * 0.5, np.zeros(200), np.ones(200)]
        self.assertEqual([y for _, y, _ in unmarked_deck_heights(self.line, leaves)], [None, None, None])


class RiverTest(unittest.TestCase):
    def test_a_pond_high_over_the_river_is_not_the_river(self):
        water = np.array([[0, -17.5, 0], [5, -20.6, 0], [9, 3.5, 0]])
        self.assertEqual(river_points(water, -17.5)[:, 0].tolist(), [0, 5])


class PlacedByHandTest(unittest.TestCase):
    def test_an_outline_redrawn_by_name_or_by_number_is_not_moved_again(self):
        houses = [{"type": "way", "id": identity, "tags": tags} for identity, tags in ((1, {"name": "Hall"}), (2, {}), (3, {}))]
        self.assertEqual(placed_by_hand({"outlines": {"Hall": [], "2": []}}, set(), houses), {1, 2})


class BesideLine(unittest.TestCase):
    def test_every_point_within_reach_of_a_slanted_line_is_kept(self):
        cloud = np.random.default_rng(3).uniform(-20, 20, (5000, 4))
        kept = beside_line([[-5, 8], [6, -3]], cloud, 1.1)
        spots = np.array([-5, 8]) + np.linspace(0, 1, 200)[:, None] * np.array([11, -11])
        is_close = np.hypot(cloud[:, None, 0] - spots[:, 0], cloud[:, None, 2] - spots[:, 1]).min(axis=1) < 1.1
        self.assertLess(len(kept), len(cloud) / 5)
        self.assertEqual({tuple(row) for row in cloud[is_close]} - {tuple(row) for row in kept}, set())
