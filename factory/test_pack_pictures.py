import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

from pack_pictures import pack


class PackPicturesTest(unittest.TestCase):
    def test_ground_and_roads_come_back_exactly(self):
        noise = np.random.default_rng(3).integers(0, 256, (40, 60, 3), dtype=np.uint8)
        with tempfile.TemporaryDirectory() as folder:
            source, target = Path(folder, "in"), Path(folder, "out")
            source.mkdir()
            target.mkdir()
            for name in ("ground.png", "roads.png", "aerial.jpg"):
                Image.fromarray(noise).save(source / name)
            pack(source, target)
            for name in ("ground", "roads"):
                np.testing.assert_array_equal(np.asarray(Image.open(target / f"{name}.webp").convert("RGB")), noise)
            self.assertEqual(Image.open(target / "aerial.webp").size, (60, 40))
            for name in ("ground", "roads", "aerial"):
                self.assertEqual(Image.open(target / f"{name}-small.webp").size, (15, 10))


if __name__ == "__main__":
    unittest.main()
