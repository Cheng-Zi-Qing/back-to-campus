import math
import unittest

from ring_fit import area_of, is_within, kept_inside

NOTCHED = [(0, 0), (40, 0), (40, 30), (24, 30), (24, 26), (16, 26), (16, 30), (0, 30)]


class KeptInside(unittest.TestCase):
    def test_a_wall_that_cuts_across_a_notch_follows_the_notch(self):
        fitted = kept_inside([(0, 10), (40, 10), (40, 30), (0, 30)], NOTCHED)
        self.assertEqual(fitted, [(0, 10), (40, 10), (40, 30), (24, 30), (24, 26), (16, 26), (16, 30), (0, 30)])

    def test_a_wall_two_centimetres_off_the_outline_still_follows_the_notch(self):
        ring = [(16, 29.97) if corner == (16, 30) else corner for corner in NOTCHED]
        fitted = kept_inside([(0, 10), (40, 10), (40, 30), (0, 30)], ring)
        self.assertIn((24, 26), fitted)
        self.assertIn((16, 26), fitted)

    def test_a_corner_outside_the_building_moves_onto_its_wall(self):
        fitted = kept_inside([(5, 5), (43, 5), (43, 20), (5, 20)], NOTCHED)
        self.assertTrue(all(x <= 40 for x, _ in fitted))

    def test_a_tier_that_already_fits_is_left_alone(self):
        tier = [(5, 5), (35, 5), (35, 20), (5, 20)]
        self.assertEqual(kept_inside(tier, NOTCHED), tier)

    def test_every_wall_ends_up_inside_at_every_angle(self):
        for degrees in range(0, 90, 7):
            turn = math.radians(degrees)
            turned = lambda points: [(x * math.cos(turn) - z * math.sin(turn), x * math.sin(turn) + z * math.cos(turn)) for x, z in points]
            ring, tier = turned(NOTCHED), turned([(1, 10), (40.5, 10), (39, 31), (-1, 29)])
            fitted = kept_inside(tier, ring)
            walls = zip(fitted, [*fitted[1:], fitted[0]])
            spots = [(a[0] + (b[0] - a[0]) * step / 20, a[1] + (b[1] - a[1]) * step / 20) for a, b in walls for step in range(20)]
            self.assertTrue(all(is_within(spot, ring, slack=0.06) for spot in spots), degrees)
            self.assertLess(abs(abs(area_of(fitted)) / abs(area_of(tier)) - 1), 0.12)


if __name__ == "__main__":
    unittest.main()
