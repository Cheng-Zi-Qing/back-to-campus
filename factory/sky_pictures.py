import sys
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, distance_transform_edt, find_objects, gaussian_filter, label

SOURCES = "https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/"
EVENING = "wasteland_clouds_puresky"
CUMULUS = "kloofendal_48d_partly_cloudy_puresky"
PHOTO_SIZE = (8192, 2048)
PAINTED_SIZE = (4096, 1024)
BRUSH_PIXELS = (4, 7)
GAP_PIXELS = 32
SMALLEST_CLOUD = 400
BROAD_CLOUD = 60_000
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


def closed(cloud: Any, reach: int) -> Any:
    roomy = np.pad(cloud, reach + 1)
    grown = distance_transform_edt(~roomy) <= reach
    return binary_fill_holes(distance_transform_edt(grown) > reach)[reach + 1 : -reach - 1, reach + 1 : -reach - 1]


def without_holes(cover: Any) -> Any:
    clouds, _ = label(cover > 0.5)
    whole = np.zeros(cover.shape)
    for number, place in enumerate(find_objects(clouds), start=1):
        cloud = clouds[place] == number
        if cloud.sum() > SMALLEST_CLOUD:
            whole[place] = np.maximum(whole[place], closed(cloud, GAP_PIXELS if cloud.sum() < BROAD_CLOUD else GAP_PIXELS // 4))
    return np.maximum(cover, gaussian_filter(whole, 1.5, mode=WRAP))


def painted_clouds(picture: Any) -> Any:
    for radius in BRUSH_PIXELS:
        picture = brush(picture, radius)
    whiteness = picture[..., 0] / np.maximum(picture[..., 2], 1e-3)
    cover = without_holes(ramp(whiteness, 0.7, 0.9))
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
    upper_half(evening, PHOTO_SIZE).save(Path(out) / "evening_scattered.jpg", quality=86, optimize=True)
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
