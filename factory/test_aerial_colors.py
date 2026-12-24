import unittest

import numpy as np
from aerial_colors import CLEAR_LEVELS, levels_of, without_haze
from PIL import Image

EXTENT = {"west": 0, "east": 400, "north": 0, "south": 400}
STREETS = [[(0, 200), (400, 200)]]


def scene(grass, asphalt, roof, shade):
    pixels = np.zeros((400, 400, 3), "u1")
    pixels[:] = grass
    pixels[196:205] = asphalt
    pixels[170:180, 50:120] = roof
    pixels[220:230, 50:120] = shade
    return Image.fromarray(pixels)


class WithoutHaze(unittest.TestCase):
    hazy = scene(grass=(150, 175, 180), asphalt=(204, 200, 198), roof=(250, 246, 238), shade=(102, 133, 163))

    def test_dark_street_and_bright_land_on_the_clear_photo(self):
        clear = without_haze(self.hazy, levels_of(self.hazy, EXTENT, STREETS))
        for spot, name in (((80, 225), "dark"), ((80, 200), "street"), ((80, 175), "bright")):
            for seen, wanted in zip(clear.getpixel(spot), CLEAR_LEVELS[name]):
                self.assertAlmostEqual(seen, wanted, delta=2)

    def test_grass_hidden_by_blue_haze_is_green_again(self):
        red, green, blue = without_haze(self.hazy, levels_of(self.hazy, EXTENT, STREETS)).getpixel((300, 300))
        self.assertGreater(green, red)
        self.assertGreater(green, blue)

    def test_places_outside_the_photo_stay_black(self):
        self.assertEqual(without_haze(Image.new("RGB", (4, 4)), levels_of(self.hazy, EXTENT, STREETS)).getpixel((1, 1)), (0, 0, 0))


if __name__ == "__main__":
    unittest.main()
