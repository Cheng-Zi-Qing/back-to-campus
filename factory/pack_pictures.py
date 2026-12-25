import sys
from pathlib import Path

import numpy as np
from PIL import Image

EXACT = ("ground.png", "roads.png")
PHOTO = "aerial.jpg"
PHOTO_QUALITY = 80


def pack(source: Path, target: Path) -> None:
    for name in EXACT:
        picture = Image.open(source / name).convert("RGB")
        packed = target / f"{Path(name).stem}.webp"
        picture.save(packed, lossless=True, quality=80, method=4, exact=True)
        if not np.array_equal(np.asarray(picture), np.asarray(Image.open(packed).convert("RGB"))):
            raise ValueError(f"{name} changed while it was packed")
    Image.open(source / PHOTO).convert("RGB").save(target / f"{Path(PHOTO).stem}.webp", quality=PHOTO_QUALITY, method=4)


if __name__ == "__main__":
    pack(Path(sys.argv[1]), Path(sys.argv[2]))
