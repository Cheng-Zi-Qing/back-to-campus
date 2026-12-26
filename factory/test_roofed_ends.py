import unittest

import numpy as np

from deck_levels import places_off
from roofed_ends import is_even, without_roofed_ends


def deck_of(*heights):
    return [[index * 4, height, 0] for index, height in enumerate(heights)]


class RoofedEnds(unittest.TestCase):
    def test_the_roof_over_a_landing_is_not_the_deck(self):
        self.assertEqual(without_roofed_ends(deck_of(7.0, 6.5, 1.7, 1.6, 1.7, None)), deck_of(1.7, 1.7, 1.7, 1.6, 1.7, None))
        self.assertEqual(without_roofed_ends(deck_of(-5.2, -4.0, -3.0, 6.5)), deck_of(-5.2, -4.0, -3.0, -3.0))

    def test_a_deck_without_a_roof_stays_as_it_is(self):
        for deck in (deck_of(1, 1.5, 2, 2.5), deck_of(None, 1, 1, None), deck_of(None, None), deck_of(9, 1), deck_of(18, 18, 18, 18, 7, 7, 7)):
            self.assertEqual(without_roofed_ends(deck), deck)

    def test_stairs_may_climb_faster_than_a_walk(self):
        flight = deck_of(-5.2, None, -1.8, -1.9, -0.4, 1.6)
        self.assertTrue(is_even(flight, is_stair=True))
        self.assertFalse(is_even(flight, is_stair=False))
        self.assertFalse(is_even(deck_of(0, 5), is_stair=True))


class DeckLevels(unittest.TestCase):
    def test_a_deck_on_the_street_below_its_bridge_is_off(self):
        x = np.linspace(-1, 9, 200)
        scan = np.c_[x, np.full(200, 6.0), np.zeros(200), np.ones(200)]
        self.assertEqual([round(gap) for _, _, gap in places_off([[0, 0, 0], [4, 0, 0], [8, 0, 0]], scan)], [6, 6, 6])
        self.assertEqual(places_off([[0, 6.2, 0], [4, 5.9, 0], [8, 6, 0]], scan), [])


if __name__ == "__main__":
    unittest.main()
