import unittest

import numpy as np

from alignment import SOURCES, aerial_bounds, best_shift, source_offset
from geo import LocalFrame

RNG = np.random.default_rng(3)


def blocks(shape, count):
    mask = np.zeros(shape)
    for row, column in zip(RNG.integers(20, shape[0] - 40, count), RNG.integers(20, shape[1] - 40, count)):
        mask[row:row + 14, column:column + 20] = 1
    return mask


class BestShiftTest(unittest.TestCase):
    def test_finds_how_far_a_noisy_copy_was_moved(self):
        mapped = blocks((300, 400), 30)
        for across, down in ((3, -2), (0, 0), (-5, 4)):
            measured = np.roll(mapped, (down, across), (0, 1)) + RNG.normal(0, 0.4, mapped.shape)
            found = best_shift(mapped, measured, per_meter=2)
            self.assertAlmostEqual(found[0], across / 2, delta=0.2)
            self.assertAlmostEqual(found[1], down / 2, delta=0.2)


class SourceOffsetTest(unittest.TestCase):
    def test_a_school_that_was_never_measured_is_left_alone(self):
        for source in SOURCES:
            self.assertEqual(source_offset({}, source), (0, 0))

    def test_moves_the_aerial_photo_back_by_its_offset(self):
        frame = LocalFrame({"latitude": 42, "longitude": -87})
        bounds = {"west": -87.01, "east": -86.99, "north": 42.01, "south": 41.99}
        plain, moved = aerial_bounds(frame, bounds, {}), aerial_bounds(frame, bounds, {"sourceOffsets": {"aerial": [-1.5, 0.5]}})
        self.assertAlmostEqual(moved["west"] - plain["west"], 1.5)
        self.assertAlmostEqual(moved["south"] - plain["south"], -0.5)


if __name__ == "__main__":
    unittest.main()
