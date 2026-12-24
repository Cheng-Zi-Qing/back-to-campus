import numpy as np
from PIL import Image, ImageDraw

from ground_plan import STREET_KINDS

CLEAR_LEVELS = {"dark": (49, 57, 62), "street": (172, 167, 152), "bright": (228, 227, 220)}
SAMPLE_PIXELS = 1600
LANE_PIXELS = 1
BESIDE_STREETS_METERS = 40


def street_masks(size, extent, streets):
    lane, beside = Image.new("L", size), Image.new("L", size)
    across, down = size[0] / (extent["east"] - extent["west"]), size[1] / (extent["south"] - extent["north"])
    for street in streets:
        points = [((x - extent["west"]) * across, (z - extent["north"]) * down) for x, z in street]
        ImageDraw.Draw(lane).line(points, fill=1, width=LANE_PIXELS)
        ImageDraw.Draw(beside).line(points, fill=1, width=round(2 * BESIDE_STREETS_METERS * across))
    return np.asarray(lane) > 0, np.asarray(beside) > 0


def levels_of(photo, extent, streets):
    pixels = np.asarray(photo.resize((SAMPLE_PIXELS, SAMPLE_PIXELS), Image.BOX))
    lane, beside = street_masks((SAMPLE_PIXELS, SAMPLE_PIXELS), extent, streets)
    is_photographed = pixels.sum(axis=2) > 0
    around = pixels[beside & is_photographed]
    return {"dark": np.percentile(around, 1, axis=0), "street": np.median(pixels[lane & is_photographed], axis=0), "bright": np.percentile(around, 99, axis=0)}


def without_haze(photo, levels):
    order = ("dark", "street", "bright")
    tables = [np.interp(np.arange(256), [0, *(levels[name][channel] for name in order)], [0, *(CLEAR_LEVELS[name][channel] for name in order)]) for channel in range(3)]
    return photo.point([round(value) for table in tables for value in table])


def streets_of(features):
    return [points for _, tags, points in features if tags.get("highway") in STREET_KINDS and "tunnel" not in tags]
