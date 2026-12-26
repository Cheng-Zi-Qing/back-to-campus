import unittest

from describe_buildings import doors_of
from doors import MOST_DOORS, entrances_in, find_doors

HALL = {"type": "campus", "ring": [(0, 0), (60, 0), (60, 20), (0, 20)], "isLandmark": False}
WALK = {"kind": "footway", "bridge": False, "tunnel": False}


def walk(*points, **changes):
    return {**WALK, "points": list(points), **changes}


class Doors(unittest.TestCase):
    def test_a_walk_that_ends_at_a_wall_marks_a_door(self):
        self.assertEqual(find_doors(HALL, [walk((20, -30), (20, -0.5))], []), [[20.0, 0.0]])

    def test_a_walk_that_passes_by_marks_none(self):
        self.assertEqual(find_doors(HALL, [walk((5, -1), (40, -1))], []), [])

    def test_a_skywalk_or_a_tunnel_marks_no_door_on_the_ground(self):
        self.assertEqual(find_doors(HALL, [walk((20, -30), (20, 0), bridge=True), walk((40, -30), (40, 0), tunnel=True)], []), [])

    def test_a_mapped_entrance_comes_before_a_walk_and_the_main_one_first(self):
        marks = [{"x": 10, "z": 0.4, "kind": "yes"}, {"x": 50, "z": 20.3, "kind": "main"}]
        self.assertEqual(find_doors(HALL, [walk((30, -30), (30, 0))], marks), [[50, 20], [10, 0], [30, 0]])

    def test_the_door_nearest_the_street_leads_among_equals(self):
        walks = [walk((10, -30), (10, 0)), walk((40, 50), (40, 20))]
        self.assertEqual(find_doors(HALL, walks, [], street=(40, 60))[0], [40, 20])

    def test_two_marks_of_one_door_count_once(self):
        self.assertEqual(len(find_doors(HALL, [walk((20, -30), (20, 0))], [{"x": 24, "z": 0, "kind": "yes"}])), 1)

    def test_an_entrance_of_the_house_next_door_is_left_alone(self):
        self.assertEqual(find_doors(HALL, [], [{"x": 20, "z": -9, "kind": "yes"}]), [])

    def test_a_house_and_a_crafted_hall_keep_their_own_doors(self):
        for own in ({"type": "house"}, {"isLandmark": True}):
            self.assertEqual(find_doors({**HALL, **own}, [walk((20, -30), (20, 0))], []), [])

    def test_a_ramp_and_a_shop_get_the_entrances_on_the_map_but_none_from_a_walk(self):
        marks = [{"x": 10, "z": 0, "kind": "yes"}]
        for kind in ("ramp", "shop"):
            self.assertEqual(find_doors({**HALL, "type": kind}, [walk((40, -30), (40, 0))], marks), [[10, 0]])

    def test_a_hall_never_gets_more_doors_than_the_limit(self):
        ring = [(0, 0), (300, 0), (300, 20), (0, 20)]
        walks = [walk((x, -30), (x, 0)) for x in range(10, 290, 12)]
        self.assertEqual(len(find_doors({**HALL, "ring": ring}, walks, [])), MOST_DOORS)

    def test_doors_known_from_a_photo_lead_in_the_order_given(self):
        marks = [{"x": 10, "z": 0, "kind": "main"}]
        self.assertEqual(find_doors({**HALL, "knownDoors": [[60, 10], [30, 20]]}, [], marks), [[60, 10], [30, 20], [10, 0]])

    def test_keeps_two_doors_seen_on_either_side_of_a_narrow_link(self):
        self.assertEqual(find_doors({**HALL, "ring": [[0, 0], [6, 0], [6, 30], [0, 30]], "knownDoors": [[0, 15], [6, 15]]}, [], []), [[0, 15], [6, 15]])

    def test_only_public_entrances_are_read_from_the_map(self):
        node = {"type": "node", "lon": 3, "lat": 4}
        elements = [{**node, "tags": {"entrance": kind}} for kind in ("main", "yes", "staircase", "emergency")] + [{**node, "tags": {"natural": "tree"}}]
        self.assertEqual([mark["kind"] for mark in entrances_in(elements, lambda lon, lat: (lon, lat))], ["main", "yes"])


class DoorsOfTest(unittest.TestCase):
    def test_a_redrawn_outline_keeps_the_doors_found_on_the_surveyed_one(self):
        school = {"outlines": {"Hall": []}}
        self.assertEqual(doors_of({"doors": [[1, 2]]}, "Hall", school, lambda _: []), [[1, 2]])
        self.assertEqual(doors_of({}, "Hall", school, lambda _: [[3, 4]]), [[3, 4]])
        self.assertEqual(doors_of({"doors": [[1, 2]]}, "Other", school, lambda _: [[3, 4]]), [[3, 4]])


if __name__ == "__main__":
    unittest.main()
