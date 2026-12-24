import unittest

from PIL import Image

from wall_colors import brick_colors


class BrickColorsTest(unittest.TestCase):
    def test_tells_the_sunlit_wall_from_the_shaded_one_and_ignores_the_sky(self):
        picture = Image.new("RGB", (100, 100), (90, 140, 220))
        picture.paste((80, 45, 38), (0, 20, 100, 65))
        picture.paste((154, 100, 84), (0, 65, 100, 100))
        self.assertEqual(brick_colors(picture)["sunlit"], "#9a6454")
        self.assertEqual(brick_colors(picture)["middle"], "#502d26")

    def test_says_nothing_without_brick(self):
        self.assertIsNone(brick_colors(Image.new("RGB", (20, 20), (90, 140, 220))))


if __name__ == "__main__":
    unittest.main()
