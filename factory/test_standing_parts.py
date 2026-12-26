import unittest

from ring_fit import is_within, nearest_place
from standing_parts import set_on_each_other

OUTER = [(0, 0), (60, 0), (60, 40), (0, 40)]
LOWER = [(5, 5), (40, 5), (40, 30), (5, 30)]


def reach(ring, below):
    return max((0 if is_within(point, below) else nearest_place(point, below)[0] for point in ring), default=0)


class SetOnEachOther(unittest.TestCase):
    def test_an_upper_part_does_not_reach_out_over_the_part_below(self):
        upper = [(20, 6), (41, 4), (41, 31), (20, 31)]
        lower, placed = set_on_each_other([{"ring": LOWER, "base": 6, "top": 12}, {"ring": upper, "base": 12, "top": 18}], OUTER)
        self.assertEqual(lower, LOWER)
        self.assertLess(reach(placed, lower), 0.01)

    def test_a_third_part_stands_on_the_second_as_it_was_placed(self):
        second, third = [(20, 6), (41, 4), (41, 31), (20, 31)], [(28, 12), (42, 12), (42, 22), (28, 22)]
        parts = [{"ring": LOWER, "base": 6, "top": 12}, {"ring": second, "base": 12, "top": 18}, {"ring": third, "base": 18, "top": 24}]
        _, placed, top = set_on_each_other(parts, OUTER)
        self.assertLess(reach(top, placed), 0.01)

    def test_a_part_well_inside_stays_as_it_is(self):
        upper = [(15, 12), (28, 12), (28, 22), (15, 22)]
        self.assertEqual(set_on_each_other([{"ring": LOWER, "base": 6, "top": 12}, {"ring": upper, "base": 12, "top": 18}], OUTER)[1], upper)

    def test_a_part_stands_on_the_block_it_lies_over_not_on_its_twin(self):
        twin = [(45, 5), (58, 5), (58, 30), (45, 30)]
        upper = [(46, 6), (59, 6), (59, 29), (46, 29)]
        placed = set_on_each_other([{"ring": LOWER, "base": 6, "top": 12}, {"ring": twin, "base": 6, "top": 12}, {"ring": upper, "base": 12, "top": 18}], OUTER)[2]
        self.assertLess(reach(placed, twin), 0.01)


if __name__ == "__main__":
    unittest.main()
