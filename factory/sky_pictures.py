import sys
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SOURCES = "https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/"
EVENING = "evening_road_01_puresky"
CUMULUS = "kloofendal_48d_partly_cloudy_puresky"
PHOTO_SIZE = (8192, 2048)
PAINTED_SIZE = (4096, 1024)
BRUSH_PIXELS = (4, 7)
WRAP = ("nearest", "wrap")
Image.MAX_IMAGE_PIXELS = None


def upper_half(file: Path, size: tuple[int, int]) -> Image.Image:
    picture = Image.open(file).convert("RGB")
    return picture.crop((0, 0, picture.width, picture.height // 2)).resize(size, Image.Resampling.LANCZOS)


def brush(picture: Any, radius: int) -> Any:
    lightness = picture.mean(axis=2)
    width = radius / 2.2
    spread = gaussian_filter(lightness**2, width, mode=WRAP) - gaussian_filter(lightness, width, mode=WRAP) ** 2
    means = np.stack([gaussian_filter(picture[..., channel], width, mode=WRAP) for channel in range(3)], axis=2)
    corners = [(round(radius * np.sin(turn)), round(radius * np.cos(turn))) for turn in np.arange(8) * np.pi / 4]
    spreads = np.stack([np.roll(spread, corner, axis=(0, 1)) for corner in corners])
    choice = spreads.argmin(axis=0)
    options = np.stack([np.roll(means, corner, axis=(0, 1)) for corner in corners])
    return np.take_along_axis(options, choice[None, ..., None], axis=0)[0]


def ramp(values: Any, low: float, high: float) -> Any:
    share = np.clip((values - low) / (high - low), 0, 1)
    return share * share * (3 - 2 * share)


def painted_clouds(picture: Any) -> Any:
    for radius in BRUSH_PIXELS:
        picture = brush(picture, radius)
    whiteness = picture[..., 0] / np.maximum(picture[..., 2], 1e-3)
    cover = ramp(whiteness, 0.7, 0.9)
    light = ramp(picture.mean(axis=2), 0.38, 0.97)
    soft = gaussian_filter(cover, 0.8, mode=WRAP)
    return np.stack([light, soft, np.zeros_like(light)], axis=2)


def sun_of(file: Path) -> tuple[float, float]:
    small = np.asarray(upper_half(file, (720, 180)), dtype=float).sum(axis=2)
    blurred = gaussian_filter(small, 3, mode=WRAP)
    row, column = np.unravel_index(int(blurred.argmax()), blurred.shape)
    return (column + 0.5) / 720, 90 - (row + 0.5) / 2


def main(sources: str, out: str) -> None:
    evening, cumulus = (Path(sources) / f"{name}.jpg" for name in (EVENING, CUMULUS))
    upper_half(evening, PHOTO_SIZE).save(Path(out) / "evening_altocumulus.jpg", quality=86, optimize=True)
    upper_half(cumulus, PHOTO_SIZE).save(Path(out) / "sunny_cumulus.jpg", quality=86, optimize=True)
    clouds = painted_clouds(np.asarray(upper_half(cumulus, PAINTED_SIZE), dtype=float) / 255)
    Image.fromarray((clouds * 255).astype(np.uint8)).save(Path(out) / "painted_cumulus.jpg", quality=90, subsampling=0, optimize=True)
    for file in (evening, cumulus):
        across, degrees = sun_of(file)
        print(f"{file.stem}: sun at u {across:.3f}, {degrees:.1f} degrees up")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(f"usage: python factory/sky_pictures.py <folder with {EVENING}.jpg and {CUMULUS}.jpg from {SOURCES}> <public/sky>")
    main(sys.argv[1], sys.argv[2])
