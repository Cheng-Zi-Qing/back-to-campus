import unittest

from geo import LocalFrame
from scope import choose_scope, stretched


def site(name, x, z, half=20):
    return {"name": name, "west": x - half, "east": x + half, "north": z - half, "south": z + half}


class ChooseScope(unittest.TestCase):
    rules = {"linkMeters": 300, "marginMeters": 100}

    def test_buildings_linked_step_by_step_from_the_center_are_included(self):
        scope = choose_scope([site("a", 0, 0), site("b", 250, 0), site("c", 500, 0)], [], self.rules)
        self.assertEqual([s["name"] for s in scope["included"]], ["a", "b", "c"])

    def test_remote_buildings_are_reported_with_their_gap(self):
        scope = choose_scope([site("a", 0, 0), site("far", 2000, 0)], [], self.rules)
        self.assertEqual([(s["name"], s["gapMeters"]) for s in scope["excluded"]], [("far", 1960)])

    def test_a_remembered_place_is_always_inside(self):
        scope = choose_scope([site("a", 0, 0)], [site("dorm", 300, -1700)], self.rules)
        area = scope["areaMeters"]
        self.assertTrue(area["north"] <= -1820 and area["east"] >= 420)

    def test_buildings_beside_a_remembered_place_come_with_it(self):
        scope = choose_scope([site("a", 0, 0), site("boathouse", 100, -1700)], [site("dorm", 300, -1700)], self.rules)
        self.assertEqual(scope["excluded"], [])

    def test_area_edges_are_whole_grid_steps(self):
        area = choose_scope([site("a", 3, 7)], [], self.rules)["areaMeters"]
        self.assertTrue(all(edge % 20 == 0 for edge in area.values()))


class Frame(unittest.TestCase):
    def test_round_trip(self):
        frame = LocalFrame({"longitude": -91.53616, "latitude": 41.66131})
        x, z = frame.local(*frame.geographic(-1250, 306))
        self.assertAlmostEqual(x, -1250, places=4)
        self.assertAlmostEqual(z, 306, places=4)


class StretchedArea(unittest.TestCase):
    def test_reaches_open_water_no_building_stands_on(self):
        area = {"west": -500, "east": 400, "north": -300, "south": 300}
        self.assertEqual(stretched(area, {"east": 900, "west": -100}), {"west": -500, "east": 900, "north": -300, "south": 300})


if __name__ == "__main__":
    unittest.main()
