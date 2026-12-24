import math
import unittest

from PIL import Image

from photo_pairs import paired, viewpoint


class PhotoPairsTest(unittest.TestCase):
    def test_stands_on_the_street_side_and_looks_back_at_the_building(self):
        for street in ([50, 5], [-40, 5], [10, 60], [10, -60]):
            x, z, heading, _ = viewpoint({"ring": [[0, 0], [20, 0], [20, 10], [0, 10]], "street": street})
            toward = (10 - x, 5 - z)
            self.assertGreater((street[0] - 10) * (x - 10) + (street[1] - 5) * (z - 5), 0)
            self.assertAlmostEqual(-math.sin(heading) * math.hypot(*toward), toward[0], delta=0.2)
            self.assertAlmostEqual(-math.cos(heading) * math.hypot(*toward), toward[1], delta=0.2)

    def test_lays_two_pairs_in_a_row(self):
        picture = Image.new("RGB", (40, 30))
        self.assertEqual(paired([(picture, picture)] * 3).size, (1780, 600))


if __name__ == "__main__":
    unittest.main()
