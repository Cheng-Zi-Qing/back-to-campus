import unittest

import numpy as np

from walkable import walkable_paving

AREA = {"west": 0, "east": 4, "north": 0, "south": 4}
PAVING, LAWN, ROAD = (200, 0, 0), (0, 0, 0), (200, 200, 0)


def ground(color):
    return np.full((16, 16, 3), color, dtype=np.uint8)


class WalkablePavingTest(unittest.TestCase):
    def test_reads_one_square_per_meter(self):
        self.assertEqual(walkable_paving(ground(PAVING), [], AREA).tolist(), [[True] * 4] * 4)

    def test_leaves_out_lawns_and_roads(self):
        self.assertFalse(walkable_paving(ground(LAWN), [], AREA).any())
        self.assertFalse(walkable_paving(ground(ROAD), [], AREA).any())

    def test_leaves_out_the_floor_of_a_hall(self):
        self.assertFalse(walkable_paving(ground(PAVING), [[[-1, -1], [5, -1], [5, 5], [-1, 5]]], AREA).any())


if __name__ == "__main__":
    unittest.main()
