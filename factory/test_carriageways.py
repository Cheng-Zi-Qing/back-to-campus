import unittest

from carriageways import with_room_between
from survey import line_width


def half(x, northbound, width=13, lanes=None):
    points = [[x, 100], [x, 0]] if northbound else [[x, 0], [x, 100]]
    return {"kind": "secondary", "name": "Grand Avenue", "bridge": False, "width": width, "lanes": lanes, "oneway": True, "points": points}


def widths(lines):
    return [line["width"] for line in with_room_between(lines)]


class DividedStreetTest(unittest.TestCase):
    def test_halves_that_overlap_get_the_width_of_their_lanes(self):
        self.assertEqual(widths([half(0, True), half(10, False)]), [7.6, 7.6])

    def test_a_strip_stays_free_between_close_halves(self):
        first, second = widths([half(0, True, 14.2, 4), half(12, False, 14.2, 4)])
        self.assertLess((first + second) / 2, 12)

    def test_lanes_counted_for_both_directions_are_cut_to_what_fits(self):
        self.assertEqual([line["lanes"] for line in with_room_between([half(0, True, 14.2, 4), half(9, False, 14.2, 4)])], [2, 2])
        self.assertEqual([line["lanes"] for line in with_room_between([half(0, True), half(10, False)])], [None, None])

    def test_a_piece_with_room_follows_the_fitted_pieces_of_its_street(self):
        ahead = {**half(20, True, 14.2, 4), "points": [[0, 0], [8, -100]]}
        lines = [half(0, True, 14.2, 4), half(11, False, 14.2, 4), ahead]
        self.assertEqual(widths(lines)[2], widths(lines)[0])
        self.assertEqual(widths([*lines[:2], {**ahead, "bridge": True}])[2], 14.2)
        self.assertEqual(widths([*lines[:2], {**ahead, "name": "Elm Street"}])[2], 14.2)

    def test_the_width_is_passed_on_from_piece_to_piece(self):
        ahead, further = ({**half(0, True, 14.2, 4), "points": points} for points in ([[0, 0], [8, -100]], [[8, -100], [20, -200]]))
        self.assertEqual(len(set(widths([further, ahead, half(0, True, 14.2, 4), half(11, False, 14.2, 4)])[:3])), 1)

    def test_halves_with_room_keep_their_width(self):
        self.assertEqual(widths([half(0, True, 14, 2), half(18, False, 14, 2)]), [14, 14])

    def test_streets_that_run_the_same_way_or_both_ways_are_not_halves(self):
        self.assertEqual(widths([half(0, True), half(10, True)]), [13, 13])
        self.assertEqual(widths([{**half(0, True), "oneway": False}, half(10, False)]), [13, 13])

    def test_halves_that_only_meet_at_one_end_are_judged_by_the_rest(self):
        slanted = {**half(0, False), "points": [[0, 0], [60, 100]]}
        self.assertEqual(widths([half(0, True), slanted]), [13, 13])

    def test_a_roundabout_is_as_wide_as_its_lanes(self):
        self.assertEqual(line_width({"kind": "secondary", "lanes": None, "width": None, "junction": "roundabout"}), 7.6)

    def test_bike_lanes_need_room_beside_the_counted_lanes(self):
        street = {"kind": "secondary", "lanes": 3, "width": None}
        self.assertEqual(line_width({**street, "bikeLanes": ["left", "right"]}), line_width(street) + 3)


if __name__ == "__main__":
    unittest.main()
