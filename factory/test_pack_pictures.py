import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

from lost_ways import faults, lost_ways
from pack_pictures import near_edges, pack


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

    def test_a_narrow_walk_is_still_a_walk_in_the_small_picture(self):
        across = np.abs(np.arange(240) + 0.5 - 121)
        ground = np.zeros((240, 240, 3), dtype=np.uint8)
        ground[:, :, 0] = np.clip(128 + (3.0 - across) * 16, 0, 255)
        with tempfile.TemporaryDirectory() as folder:
            source, target = Path(folder, "in"), Path(folder, "out")
            source.mkdir()
            target.mkdir()
            Image.fromarray(ground).save(source / "ground.png")
            for name in ("roads.png", "aerial.jpg"):
                Image.fromarray(ground).save(source / name)
            pack(source, target)
            self.assertEqual(faults(lost_ways(Image.open(source / "ground.png"), Image.open(target / "ground-small.webp"))), [])

    def test_the_edge_itself_does_not_move(self):
        shades = np.arange(256, dtype=np.uint8).reshape(1, 256, 1).repeat(3, axis=2)
        lighter = np.asarray(near_edges(Image.fromarray(shades))).astype(int)[0, :, 0]
        self.assertEqual(lighter[128], 128)
        self.assertLessEqual(np.abs(lighter[64:193] - np.arange(64, 193)).max(), 4)


if __name__ == "__main__":
    unittest.main()
