import unittest

import numpy as np
from PIL import Image

from lost_ways import faults, lost_ways

PIXELS = 80


def lawn_with_walk(width: float) -> Image.Image:
    middle = np.abs(np.arange(PIXELS) + 0.5 - PIXELS / 2)
    inside = np.clip(128 + (width / 2 - middle) * 16, 0, 255)
    picture = np.zeros((PIXELS, PIXELS, 3), dtype=np.uint8)
    picture[:, :, 0] = inside
    return Image.fromarray(picture)


class LostWaysTest(unittest.TestCase):
    def test_the_same_picture_loses_nothing(self):
        walk = lawn_with_walk(8)
        self.assertEqual(lost_ways(walk, walk), {"walks": 0.0, "roads": 0.0, "rails": 0.0})

    def test_a_walk_that_got_thinner_is_a_fault(self):
        shares = lost_ways(lawn_with_walk(8), lawn_with_walk(4))
        self.assertAlmostEqual(shares["walks"], 0.5, delta=0.05)
        self.assertEqual(len(faults(shares)), 1)
        self.assertIn("walks", faults(shares)[0])

    def test_a_wider_walk_is_not_lost(self):
        self.assertEqual(faults(lost_ways(lawn_with_walk(4), lawn_with_walk(8))), [])


if __name__ == "__main__":
    unittest.main()
