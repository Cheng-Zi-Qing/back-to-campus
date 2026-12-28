"""Sunlit and shaded patches of one material in one photo: writes their colors into a school's golden/daylight.json."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

CLIPPED, MOST_CLIPPED = 0.98, 0.15


def linear(channels):
    return np.where(channels <= 0.04045, channels / 12.92, ((channels + 0.055) / 1.055) ** 2.4)


def patch_color(image, box):
    width, height = image.size
    left, top, right, bottom = (share / 100 for share in box)
    pixels = np.asarray(image.crop((int(left * width), int(top * height), int(right * width), int(bottom * height))).convert("RGB"), dtype=float) / 255
    share = float((pixels.max(axis=2) > CLIPPED).mean())
    if share > MOST_CLIPPED:
        raise ValueError(f"{share:.0%} of the patch {box} is burnt out, choose another")
    return [round(float(value), 4) for value in np.median(linear(pixels).reshape(-1, 3), axis=0)]


def measured(pair, photos):
    image = Image.open(photos / pair["photo"])
    return {**pair, "sun": patch_color(image, pair["sunBox"]), "shade": patch_color(image, pair["shadeBox"])}


if __name__ == "__main__":
    school, photo_folder = sys.argv[1:3]
    golden = Path(f"schools/{school}/golden/daylight.json")
    content = json.loads(golden.read_text())
    pairs = [measured(pair, Path(photo_folder)) for pair in content["pairs"]]
    golden.write_text(json.dumps({**content, "pairs": pairs}, indent=1) + "\n")
    print(f"{len(pairs)} pairs measured: {golden}")
