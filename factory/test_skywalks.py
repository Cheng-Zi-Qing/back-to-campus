import unittest

from ring_fit import is_within
from skywalks import is_on_road, is_skywalk, passes_by, pillars_of, without_hidden_walks

RING = [[0, 0], [60, 0], [60, 4], [0, 4]]


def line(points, **values):
    return {"kind": "service", "bridge": False, "tunnel": False, "width": 6, "points": points, **values}


class SkywalkTest(unittest.TestCase):
    def test_raised_nameless_buildings_are_skywalks(self):
        nameless = {"kind": "yes", "name": None}
        self.assertTrue(is_skywalk(nameless, {"layer": "1"}))
        self.assertTrue(is_skywalk(nameless, {"man_made": "bridge"}))
        self.assertTrue(is_skywalk({"kind": "corridor", "name": None}, {}))
        self.assertFalse(is_skywalk(nameless, {"layer": "-1"}))
        self.assertFalse(is_skywalk({"kind": "yes", "name": "Art Museum"}, {"layer": "1"}))
        self.assertFalse(is_skywalk({"kind": "roof", "name": None}, {"layer": "1"}))

    def test_a_footbridge_inside_a_skywalk_is_not_drawn_again(self):
        inside, crossing = line([[1, 2], [50, 2]], bridge=True), line([[1, 2], [90, 2]], bridge=True)
        road = line([[1, 2], [50, 2]])
        self.assertEqual(without_hidden_walks([inside, crossing, road], [RING]), [crossing, road])


class PillarTest(unittest.TestCase):
    def test_pillars_stand_inside_the_outline(self):
        spots = pillars_of(RING, [])
        self.assertEqual(len(spots), 8)
        self.assertTrue(all(is_within(spot, RING, slack=0) for spot in spots))

    def test_a_pillar_steps_aside_for_a_road(self):
        road = line([[7.5, -30], [7.5, 30]])
        spots = pillars_of(RING, [road])
        self.assertEqual(len(spots), 8)
        self.assertFalse(any(is_on_road(spot, [road]) for spot in spots))

    def test_a_road_too_wide_to_step_over_loses_its_pillars(self):
        self.assertLess(len(pillars_of(RING, [line([[7.5, -30], [7.5, 30]], width=30)])), 8)

    def test_a_canopy_has_closer_pillars_than_a_skywalk(self):
        self.assertGreater(len(pillars_of(RING, [], "canopy")), len(pillars_of(RING, [])))
        self.assertEqual(pillars_of(RING, [], "house"), [])

    def test_a_short_link_needs_no_pillars(self):
        self.assertEqual(pillars_of([[0, 0], [12, 0], [12, 4], [0, 4]], []), [])

    def test_a_road_that_only_brushes_the_wall_still_counts(self):
        beside, away = ({"width": 9, "points": [[-20, z], [80, z]]} for z in (-5, -50))
        self.assertTrue(passes_by(beside, RING))
        self.assertFalse(passes_by(away, RING))


if __name__ == "__main__":
    unittest.main()
