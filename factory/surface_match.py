import sys
from dataclasses import dataclass

import numpy as np
from PIL import Image
from scipy import ndimage

PATCH_SHARE = 0.06
WARMTH_SLACK = 0.09
PATCH_SLACK = 0.025


@dataclass(frozen=True)
class Look:
    light: float
    warmth: float
    patches: float


def look_of(pixels: np.ndarray) -> Look:
    red, green, blue = (float(pixels[:, :, channel].mean()) for channel in range(3))
    grey = pixels.mean(axis=2)
    soft = ndimage.gaussian_filter(grey, min(grey.shape) * PATCH_SHARE, mode="nearest")
    rows, columns = np.mgrid[0 : grey.shape[0], 0 : grey.shape[1]]
    slope = np.column_stack([rows.ravel(), columns.ravel(), np.ones(grey.size)])
    even = (slope @ np.linalg.lstsq(slope, soft.ravel(), rcond=None)[0]).reshape(grey.shape)
    return Look(light=float(grey.mean()), warmth=(red - blue) / max(green, 1), patches=float((soft - even).std() / max(grey.mean(), 1)))


def compared(photo: Look, ours: Look) -> list[str]:
    warmer, patchier = ours.warmth - photo.warmth, ours.patches - photo.patches
    return [
        *([f"ours is {'warmer' if warmer > 0 else 'colder'}: {ours.warmth:.2f}, photo {photo.warmth:.2f}"] if abs(warmer) > WARMTH_SLACK else []),
        *([f"ours has {'stronger' if patchier > 0 else 'weaker'} patches: {ours.patches:.3f}, photo {photo.patches:.3f}"] if abs(patchier) > PATCH_SLACK else []),
    ]


def cut_out(picture: str, box: str) -> np.ndarray:
    left, top, right, bottom = (int(value) for value in box.split(","))
    return np.asarray(Image.open(picture).convert("RGB").crop((left, top, right, bottom)), dtype=float)


def main(photo: str, photo_box: str, ours: str, our_box: str) -> int:
    seen, made = look_of(cut_out(photo, photo_box)), look_of(cut_out(ours, our_box))
    print(f"photo  {seen}\nours   {made}")
    faults = compared(seen, made)
    print("\n".join([*(f"  FAULT {fault}" for fault in faults), "NOT PASSED" if faults else "PASSED"]))
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:5]))
