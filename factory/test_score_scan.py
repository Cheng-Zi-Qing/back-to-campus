import unittest

from compare_scan import MISSING, Difference
from score_scan import is_repeated, points_of


def fault(area=100, scanned=3.0, modelled=0.0, is_thin=False, x=0.0):
    return Difference(MISSING, x, 0.0, area, scanned, modelled, is_thin)


class ScoreScan(unittest.TestCase):
    def test_a_missing_terrace_beats_a_strip_and_a_roof_detail(self):
        terrace, strip, roof = (points_of(one, 0, 5) for one in (fault(), fault(is_thin=True), fault(scanned=23.0, modelled=20.0)))
        self.assertGreater(terrace, max(strip, roof))

    def test_what_nobody_walks_past_counts_less(self):
        self.assertLess(points_of(fault(), 0, 80), points_of(fault(), 0, 5))

    def test_a_huge_height_error_does_not_drown_everything_else(self):
        self.assertEqual(points_of(fault(scanned=60.0), 0, 5), points_of(fault(scanned=8.0), 0, 5))

    def test_the_same_fault_seen_from_two_places_counts_once(self):
        self.assertTrue(is_repeated(fault(x=1.0), [fault()]))
        self.assertFalse(is_repeated(fault(x=9.0), [fault()]))


if __name__ == "__main__":
    unittest.main()
