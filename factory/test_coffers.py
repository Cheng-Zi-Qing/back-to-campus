import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "blender"))

from coffers import COFFER_HALVES, COFFER_STEP, coffer_centers, coffer_quads

STRIP = {"start": 2.6, "end": 14.0, "front": 0.01, "back": 0.65}
SPOT = (4.22, 0.385)


def height_above(quads, x, y):
    for corners, normal in quads:
        across, along = ([corner[axis] for corner in corners] for axis in (0, 1))
        if normal[2] and min(across) < x < max(across) and min(along) < y < max(along):
            return round(corners[0][2], 4)
    return None


class CofferTest(unittest.TestCase):
    def test_each_square_is_cut_one_step_deeper_than_the_one_around_it(self):
        quads = coffer_quads(STRIP, [SPOT])
        outer, inner, _ = COFFER_HALVES
        heights = [height_above(quads, SPOT[0] + reach, SPOT[1] + 0.001) for reach in (outer + 0.01, inner + 0.01, inner - 0.01, 0.001)]
        self.assertEqual(heights, [round(COFFER_STEP * level, 4) for level in range(4)])

    def test_ceiling_has_no_gaps(self):
        flat = [corners for corners, normal in coffer_quads(STRIP, [SPOT]) if normal[2]]
        area = sum((max(c[0] for c in quad) - min(c[0] for c in quad)) * (max(c[1] for c in quad) - min(c[1] for c in quad)) for quad in flat)
        self.assertAlmostEqual(area, (STRIP["end"] - STRIP["start"]) * (STRIP["back"] - STRIP["front"]), places=6)

    def test_centers_match_the_photo(self):
        centers = coffer_centers(STRIP, (4.38, 8.4))
        for measured in (2.93, 3.58, 4.22, 4.86, 5.5, 7.0, 7.65):
            self.assertLess(min(abs(center - measured) for center in centers), 0.05)


if __name__ == "__main__":
    unittest.main()
