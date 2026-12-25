import unittest

from road_lanes import backward_lanes, bike_lanes, crossing_marks, with_usual_crossings


class BackwardLanes(unittest.TestCase):
    def test_reads_how_many_lanes_run_against_the_line(self):
        self.assertEqual(backward_lanes({"lanes": "3", "lanes:forward": "2", "lanes:backward": "1"}), 1)
        self.assertEqual(backward_lanes({"lanes": "3", "lanes:forward": "1"}), 2)

    def test_a_middle_turning_lane_or_missing_counts_leave_it_open(self):
        self.assertIsNone(backward_lanes({"lanes": "3", "lanes:forward": "1", "lanes:backward": "1", "lanes:both_ways": "1"}))
        self.assertIsNone(backward_lanes({"lanes": "3", "lanes:forward": "1", "lanes:backward": "1"}))
        self.assertIsNone(backward_lanes({"lanes": "3"}))
        self.assertIsNone(backward_lanes({"lanes": "2", "lanes:forward": "2", "oneway": "yes"}))


class BikeLanes(unittest.TestCase):
    def test_reads_the_sides_that_have_a_painted_lane(self):
        self.assertEqual(bike_lanes({"cycleway": "lane"}), ["left", "right"])
        self.assertEqual(bike_lanes({"cycleway:both": "lane"}), ["left", "right"])
        self.assertEqual(bike_lanes({"cycleway:right": "lane", "cycleway:left": "shared_lane"}), ["right"])

    def test_a_one_way_street_with_no_side_named_has_its_lane_on_the_right(self):
        self.assertEqual(bike_lanes({"cycleway": "lane", "oneway": "yes"}), ["right"])

    def test_shared_lanes_are_not_painted_lanes(self):
        self.assertEqual(bike_lanes({"cycleway:both": "shared_lane"}), [])


class Crossings(unittest.TestCase):
    def test_tells_known_styles_from_paint_of_unknown_style(self):
        marks = [crossing_marks({"footway": "crossing", **tags}) for tags in ({"crossing:markings": "zebra"}, {"crossing:markings": "lines"}, {"crossing:markings": "yes"}, {"crossing": "marked"}, {"crossing": "unmarked"}, {})]
        self.assertEqual(marks, ["zebra", "lines", "unknown", "unknown", "none", "none"])
        self.assertIsNone(crossing_marks({"footway": "sidewalk"}))

    def test_unknown_paint_takes_the_usual_style_of_this_school(self):
        def styles(crossings):
            return [line["crossing"] for line in with_usual_crossings([{"crossing": crossing} for crossing in crossings])]
        self.assertEqual(styles(["zebra", "zebra", "lines", "unknown", "none", None]), ["zebra", "zebra", "lines", "zebra", "none", None])
        self.assertEqual(styles(["lines", "lines", "zebra", "unknown"])[-1], "lines")
        self.assertEqual(styles(["unknown"]), ["lines"])


if __name__ == "__main__":
    unittest.main()
