import sys
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, distance_transform_edt, gaussian_filter, percentile_filter, zoom

SOURCES = "https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/"
EVENING = "wasteland_clouds_puresky"
CUMULUS = "kloofendal_48d_partly_cloudy_puresky"
PHOTO_SIZE = (8192, 2048)
PAINTED_SIZE = (4096, 1024)
FINE_BRUSH = 3
BROAD_BRUSH = 4
COARSE = 8
CLEAREST = 25
NEARBY = (9, 150)
HAZY_DEGREES = (32, 46)
LOW_DEGREES = 6
CLOUD_WHITER = (0.06, 0.34)
CLOUDY = 0.25
EDGE_PIXELS = (4, 18)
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


def clear_whiteness(whiteness: Any) -> Any:
    rows, columns = whiteness.shape
    small = whiteness.reshape(rows // COARSE, COARSE, columns // COARSE, COARSE).mean(axis=(1, 3))
    wrapped = np.pad(small, ((0, 0), (NEARBY[1], NEARBY[1])), mode="wrap")
    beside = percentile_filter(wrapped, CLEAREST, size=NEARBY, mode="nearest")[:, NEARBY[1] : -NEARBY[1]]
    around = np.broadcast_to(np.percentile(small, CLEAREST, axis=1, keepdims=True), small.shape)
    degrees = 90 * (1 - (np.arange(small.shape[0])[:, None] + 0.5) / small.shape[0])
    clear = beside + ramp(degrees, *HAZY_DEGREES) * (np.minimum(beside, around) - beside)
    return zoom(gaussian_filter(clear, (3, 12), mode=WRAP), COARSE, order=1)


def depth_inside(cover: Any) -> Any:
    return distance_transform_edt(binary_fill_holes(cover > CLOUDY))


def with_thick_middles(cover: Any) -> Any:
    return np.maximum(cover, ramp(depth_inside(cover), *EDGE_PIXELS))


def hollow_share(cover: Any) -> float:
    middle = depth_inside(cover) > EDGE_PIXELS[1]
    return float((cover[middle] < 0.7).mean()) if middle.any() else 0.0


def painted_clouds(picture: Any) -> Any:
    soft = brush(picture, FINE_BRUSH)
    whiteness = soft[..., 0] / np.maximum(soft[..., 2], 1e-3)
    cover = with_thick_middles(ramp(whiteness - clear_whiteness(whiteness), *CLOUD_WHITER))
    light = ramp(brush(soft, BROAD_BRUSH).mean(axis=2), 0.38, 0.97)
    return np.stack([light, cover, np.zeros_like(light)], axis=2)


def thin_share(cover: Any) -> float:
    return float(((cover > 0.1) & (cover < 0.9)).sum() / max(1, (cover > 0.1).sum()))


def low_cover(cover: Any) -> float:
    rows = cover.shape[0]
    return float((cover[round(rows * (1 - LOW_DEGREES / 90)) :] > 0.5).mean())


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
    Image.fromarray((clouds * 255).astype(np.uint8)).save(Path(out) / "painted_cumulus.jpg", quality=88, optimize=True)
    for file in (evening, cumulus):
        across, degrees = sun_of(file)
        print(f"{file.stem}: sun at u {across:.3f}, {degrees:.1f} degrees up")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(f"usage: python factory/sky_pictures.py <folder with {EVENING}.jpg and {CUMULUS}.jpg from {SOURCES}> <public/sky>")
    main(sys.argv[1], sys.argv[2])
