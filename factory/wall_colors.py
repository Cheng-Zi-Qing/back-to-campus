"""Brick colour in photos and in our own pictures, measured the same way so the two can be compared."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

WORK_PIXELS = 500
BRICK_HUES = (345, 26)
LEAST_SATURATION, LEAST_BRIGHTNESS = 40, 35
SUNLIT_PERCENTILE = 60
LUMA = (0.3, 0.59, 0.11)


def brick_pixels(image):
    small = ImageOps.contain(image.convert("RGB"), (WORK_PIXELS, WORK_PIXELS))
    hue, saturation, brightness = np.asarray(small.convert("HSV")).astype(float).reshape(-1, 3).T
    degrees = hue * 360 / 255
    is_brick = ((degrees > BRICK_HUES[0]) | (degrees < BRICK_HUES[1])) & (saturation > LEAST_SATURATION) & (brightness > LEAST_BRIGHTNESS)
    return np.asarray(small).reshape(-1, 3)[is_brick]


def brick_colors(image):
    pixels = brick_pixels(image)
    if len(pixels) == 0:
        return None
    light = pixels @ LUMA
    sunlit = pixels[light >= np.percentile(light, SUNLIT_PERCENTILE)]
    return {"middle": hex_of(np.median(pixels, 0)), "sunlit": hex_of(np.median(sunlit, 0))}


def hex_of(channels):
    return "#" + "".join(f"{int(channel):02x}" for channel in channels)


if __name__ == "__main__":
    for path in sys.argv[1:]:
        print(Path(path).stem, brick_colors(Image.open(path)))
