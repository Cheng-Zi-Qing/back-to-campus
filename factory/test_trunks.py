import unittest

from ground_plan import Canvas, line_field
from survey import line_width, without_felled
from trunks import fates_of_added, off_the_road, planting_field

CANVAS = Canvas(west=-20.0, north=-20.0, width=40, depth=40)


def line(points, width, kind):
    return {"kind": kind, "width": width, "points": points, "bridge": False, "tunnel": False}


def tree(x, z, crown=4.0):
    return {"x": x, "z": z, "height": 9.0, "crownRadius": crown, "species": "oak", "isMapped": False}


STREET = line([[0, -30], [0, 30]], 8.0, "tertiary")


def planting(lines):
    return planting_field(CANVAS, line_field(CANVAS, [STREET]), lines)


class TrunksTest(unittest.TestCase):
    def test_a_trunk_in_the_street_moves_to_the_nearest_verge(self):
        [moved] = off_the_road(CANVAS, [tree(2.5, 0.0)], planting([STREET]))
        self.assertGreater(moved["x"], 4.4)
        self.assertLess(moved["x"], 5.4)
        self.assertAlmostEqual(moved["z"], 0, delta=0.6)

    def test_a_tree_beside_the_street_stays_exactly_where_it_was(self):
        self.assertEqual(off_the_road(CANVAS, [tree(9.3, 1.1)], planting([STREET])), [tree(9.3, 1.1)])

    def test_a_tree_whose_crown_cannot_reach_the_verge_is_not_a_tree(self):
        self.assertEqual(off_the_road(CANVAS, [tree(0.0, 0.0, crown=1.0)], planting([STREET])), [])

    def test_a_trunk_leaves_a_footpath_but_may_stand_in_a_pedestrian_street(self):
        path, mall = (line([[12, -30], [12, 30]], width, kind) for width, kind in ((2.4, "footway"), (6.0, "pedestrian")))
        [beside] = off_the_road(CANVAS, [tree(12.2, 0.0)], planting([STREET, path]))
        self.assertGreater(abs(beside["x"] - 12), 1.4)
        self.assertEqual(off_the_road(CANVAS, [tree(12.2, 0.0)], planting([STREET, mall])), [tree(12.2, 0.0)])

    def test_the_rebuild_says_which_added_trees_it_moved_or_dropped(self):
        beside, moved, dropped, missing = tree(9.3, 1.1), tree(2.5, 0.0), tree(0.0, 9.0, crown=1.0), tree(-15.0, 3.0)
        said = fates_of_added(CANVAS, [beside, moved, dropped, missing], {"standing": [beside, moved, dropped], "taken": planting([STREET])})
        self.assertEqual(len(said), 3)
        self.assertRegex(said[0], r"^moved [12]\.\d m: 2\.5,0\.0 now stands at [45]\.\d,")
        self.assertRegex(said[1], r"^dropped: 0\.0,9\.0, a street or path is there and no free ground within 2\.0 m")
        self.assertRegex(said[2], r"^dropped: -15\.0,3\.0, not among the standing trees")

    def test_the_rebuild_says_nothing_about_trees_that_stand_where_they_were_put(self):
        self.assertEqual(fates_of_added(CANVAS, [tree(9.3, 1.1)], {"standing": [tree(9.3, 1.1)], "taken": planting([STREET])}), [])


class LineWidthTest(unittest.TestCase):
    def test_a_width_no_street_can_have_is_ignored(self):
        street = {"kind": "tertiary", "lanes": 2, "width": "80"}
        self.assertEqual(line_width(street), line_width({**street, "width": None}))
        self.assertEqual(line_width({**street, "width": "12.5"}), 12.5)

    def test_a_slip_road_is_as_wide_as_a_road(self):
        self.assertGreater(line_width({"kind": "primary_link", "lanes": 1, "width": None}), 3.5)

    def test_a_tree_the_scan_still_shows_but_a_newer_photo_does_not_is_left_out(self):
        trees = [tree(3.0, 4.0), tree(15.0, 4.0)]
        self.assertEqual(without_felled(trees, [{"x": 4.0, "z": 5.0, "evidence": "Street View"}]), [trees[1]])
        self.assertEqual(without_felled(trees, []), trees)

if __name__ == "__main__":
    unittest.main()
