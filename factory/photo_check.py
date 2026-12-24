from typing import TypedDict

import numpy as np
from numpy.typing import NDArray
from scipy.ndimage import gaussian_filter

Picture = NDArray[np.float64]
PHOTO_ASPECT = 0.9
SMOOTHING = 1.5
STRONG_EDGE = 4
TINY = 1e-9
SEARCH_REACH = 14
TILES = 3
RELIABLE_MATCH = 0.3


class View(TypedDict):
    key: str
    label: str
    x: float
    y: float
    height: float


def crop_box(view: View, aspect: float) -> tuple[int, int, int, int]:
    width = view["height"] * aspect
    left, top = round(view["x"] - width / 2), round(view["y"] - view["height"] / 2)
    return left, top, left + round(width), top + round(view["height"])


def slopes(picture: Picture) -> list[Picture]:
    parts = np.gradient(gaussian_filter(np.log1p(picture.mean(2)), SMOOTHING))
    usual = float(np.median(np.hypot(*parts))) * STRONG_EDGE + TINY
    return [np.asarray(np.clip(part / usual, -1, 1)) for part in parts]


def match_shift(ours: Picture, theirs: Picture, reach: int) -> tuple[int, int, float]:
    first, second = slopes(ours), slopes(theirs)
    height, width = first[0].shape
    core = [part[reach : height - reach, reach : width - reach] for part in first]
    strength = sum(float((part**2).sum()) for part in core)
    best = (0, 0, -1.0)
    for down in range(-reach, reach + 1):
        for across in range(-reach, reach + 1):
            other = [part[reach + down : height - reach + down, reach + across : width - reach + across] for part in second]
            product = sum(float((a * b).sum()) for a, b in zip(core, other))
            score = product / (np.sqrt(strength * sum(float((part**2).sum()) for part in other)) + TINY)
            best = max(best, (across, down, float(score)), key=lambda found: found[2])
    return best


def shift_between(ours: Picture, theirs: Picture) -> tuple[int, int]:
    return match_shift(ours, theirs, SEARCH_REACH)[:2]


def local_shifts(ours: Picture, theirs: Picture) -> list[float | None]:
    height, width = (side // TILES for side in ours.shape[:2])
    found: list[float | None] = []
    for row in range(TILES):
        for column in range(TILES):
            tile = (slice(row * height, (row + 1) * height), slice(column * width, (column + 1) * width))
            across, down, score = match_shift(ours[tile], theirs[tile], SEARCH_REACH)
            found.append(float(np.hypot(across, down)) if score >= RELIABLE_MATCH else None)
    return found


def median_tone(shot: Picture, view: View, box: list[float]) -> list[int]:
    left, top, _, _ = crop_box(view, PHOTO_ASPECT)
    scale = shot.shape[0] / view["height"]
    x0, y0, x1, y1 = (round((value - start) * scale) for value, start in zip(box, (left, top, left, top)))
    return [round(value) for value in np.median(shot[y0:y1, x0:x1].reshape(-1, 3), axis=0).tolist()]
