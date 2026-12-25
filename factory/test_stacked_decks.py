import unittest

from stacked_decks import settled_decks

UPPER = {"deck": [[0, 6.0, -20], [0, 6.0, -10], [0, 6.0, 0], [0, 6.0, 10], [0, 6.0, 20]]}
RAMP = {"deck": [[-16, 0.0, 0], [-12, 1.0, 0], [-8, 2.0, 0], [-3, 6.0, 0], [1, 6.0, 0], [8, 6.0, 0.0], [12, 7.0, 0]]}


class StackedDecks(unittest.TestCase):
    def test_a_ramp_under_a_bridge_keeps_its_slope_although_the_laser_saw_only_the_bridge(self):
        lower = settled_decks([UPPER, RAMP])[1]["deck"]
        self.assertAlmostEqual(lower[3][1], 3.25, places=2)
        self.assertAlmostEqual(lower[4][1], 4.25, places=2)
        self.assertEqual([lower[0][1], lower[1][1], lower[2][1], lower[6][1]], [0.0, 1.0, 2.0, 7.0])

    def test_the_upper_bridge_stays_as_it_is(self):
        self.assertEqual(settled_decks([UPPER, RAMP])[0], UPPER)

    def test_bridges_that_only_meet_at_their_ends_stay_as_they_are(self):
        onward = {"deck": [[0, 6.0, 20], [3, 9.0, 22], [9, 6.0, 25]]}
        self.assertEqual(settled_decks([UPPER, onward]), [UPPER, onward])

    def test_a_spiral_keeps_its_heights_beside_the_end_where_it_goes_on(self):
        first = {"deck": [[-20, 8.0, 0], [-10, 8.0, 0], [0, 8.0, 0], [4, 7.5, 4]]}
        second = {"deck": [[4, 7.5, 4], [2, 7.2, 7], [-6, 6.5, 8], [-9, 5.8, 4], [-9, 8.0, 0], [-9, 4.0, -9]]}
        heights = [height for _, height, _ in settled_decks([first, second])[1]["deck"]]
        self.assertEqual(heights[:4], [7.5, 7.2, 6.5, 5.8])
        self.assertLess(heights[4], 5.8)
        self.assertGreater(heights[4], 4.0)

    def test_a_ramp_that_dives_under_the_leg_where_both_meet_is_put_right_too(self):
        first = {"deck": [[-20, 8.0, 0], [-10, 8.0, 0], [0, 7.8, 0], [4, 7.5, 9]]}
        second = {"deck": [[4, 7.5, 9], [-6, 6.5, 9], [-12, 5.8, 6], [-8, 5.2, -9], [3, 4.8, -9], [3, 7.7, 2], [3, 7.6, 12], [3, 3.0, 24]]}
        heights = [height for _, height, _ in settled_decks([first, second])[1]["deck"]]
        self.assertLess(heights[5], 4.8)
        self.assertGreater(heights[5], 3.0)

    def test_small_differences_are_left_as_measured(self):
        nearly = {"deck": [[-16, 6.0, 0], [-3, 6.4, 0], [3, 6.3, 0], [12, 6.0, 0]]}
        self.assertEqual(settled_decks([UPPER, nearly])[1], nearly)

    def test_a_path_that_only_borrowed_the_height_of_the_bridge_above_it_has_no_height(self):
        borrowed = {"deck": [[-12, None, 0], [-2, 6.0, 0], [2, 6.1, 0], [12, None, 0]]}
        self.assertEqual([height for _, height, _ in settled_decks([UPPER, borrowed])[1]["deck"]], [None] * 4)

    def test_heights_nobody_measured_are_left_open(self):
        blind = {"deck": [[-16, None, 0], [0, None, 0], [12, None, 0]]}
        self.assertEqual(settled_decks([UPPER, blind])[1], blind)


if __name__ == "__main__":
    unittest.main()
