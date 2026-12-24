import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

BACKGROUND_LEVEL = 26
CHROMA_KEPT = 0.35
MEAN_LEVEL = 0.8
MIN_PIXELS = 4000
SPRITE_SIZE = 256


def cut_sprites(photo: np.ndarray) -> list[Image.Image]:
    solid = ndimage.binary_opening(photo.max(axis=2) > BACKGROUND_LEVEL, iterations=1)
    labels, count = ndimage.label(ndimage.binary_dilation(solid, iterations=3))
    sprites = []
    for label, box in enumerate(ndimage.find_objects(labels), start=1):
        mask = solid[box] & (labels[box] == label)
        if mask.sum() >= MIN_PIXELS:
            sprites.append(neutral_sprite(photo[box].astype(float) / 255, mask))
    return sprites


def neutral_sprite(color: np.ndarray, mask: np.ndarray) -> Image.Image:
    mean = color[mask].mean(axis=0)
    level = color @ np.array([0.3, 0.6, 0.1]) / (mean @ np.array([0.3, 0.6, 0.1]))
    neutral = level[..., None] * (1 - CHROMA_KEPT) + color / mean * CHROMA_KEPT
    pixels = np.dstack([np.clip(neutral * MEAN_LEVEL, 0, 1), mask])
    pixels[~mask, :3] = MEAN_LEVEL
    image = Image.fromarray((pixels * 255).astype(np.uint8), "RGBA")
    image.thumbnail((SPRITE_SIZE, SPRITE_SIZE), Image.LANCZOS)
    return image


def main(photo_path: str, output_prefix: str) -> None:
    sprites = cut_sprites(np.array(Image.open(photo_path).convert("RGB")))
    for index, sprite in enumerate(sprites):
        sprite.save(Path(f"{output_prefix}_{index}.png"))
    print(output_prefix, [sprite.size for sprite in sprites])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
