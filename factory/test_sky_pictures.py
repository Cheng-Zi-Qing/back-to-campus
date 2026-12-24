import unittest
from pathlib import Path

import numpy as np
from PIL import Image

from sky_pictures import hollow_share, low_cover, painted_clouds, thin_share

PAINTED = Path(__file__).parent.parent / "public" / "sky" / "painted_cumulus.jpg"
SKY = (0.3, 0.55, 0.9)
CLOUD = (0.95, 0.95, 0.97)
HAZE = (0.8, 0.85, 0.9)


def painted_cover():
    return np.asarray(Image.open(PAINTED).convert("RGB"), dtype=float)[..., 1] / 255


class PaintedClouds(unittest.TestCase):
    def test_have_thin_edges(self):
        self.assertGreater(thin_share(painted_cover()), 0.2)

    def test_are_thick_in_the_middle(self):
        self.assertLess(hollow_share(painted_cover()), 0.02)

    def test_do_not_turn_the_haze_over_the_horizon_into_a_wall(self):
        self.assertLess(low_cover(painted_cover()), 0.35)

    def test_stand_out_where_even_haze_does_not(self):
        picture = np.empty((1024, 2048, 3))
        picture[:] = SKY
        picture[-160:] = HAZE
        picture[600:680, 400:520] = CLOUD
        cover = painted_clouds(picture)[..., 1]
        self.assertGreater(cover[640, 460], 0.9)
        self.assertLess(cover[300, 1200], 0.1)
        self.assertLess(cover[-40].max(), 0.1)


if __name__ == "__main__":
    unittest.main()
