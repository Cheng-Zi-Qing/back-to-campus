import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

PATCH_CORNER = (620, 170)
SIZE = 1024
SEAM = 150
FLATTEN = 12
RANGE = 2.5


def main(photo: str, output: str) -> None:
    pixels = np.array(Image.open(photo).convert("RGB")).astype(float) / 255
    left, top = PATCH_CORNER
    reach = SIZE + SEAM
    linear = np.where(pixels > 0.04045, ((pixels + 0.055) / 1.055) ** 2.4, pixels / 12.92)
    patch = linear[top : top + reach, left : left + reach]
    even = patch / np.dstack([gaussian_filter(patch[..., channel], FLATTEN) for channel in range(3)])
    tile = close_seam(close_seam(even).transpose(1, 0, 2)).transpose(1, 0, 2)
    tile = tile / tile.mean((0, 1))
    Image.fromarray((np.clip(tile / RANGE, 0, 1) ** 0.5 * 255).astype(np.uint8)).save(output, quality=92)
    print("contrast", tile.std((0, 1)).round(3))


def close_seam(image: np.ndarray) -> np.ndarray:
    weight = np.linspace(0, 1, SEAM)[:, None, None]
    body = image[:SIZE].copy()
    body[:SEAM] = body[:SEAM] * np.sqrt(weight) + image[SIZE : SIZE + SEAM] * np.sqrt(1 - weight) + (1 - np.sqrt(weight) - np.sqrt(1 - weight))
    return body


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
