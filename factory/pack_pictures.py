import sys
from pathlib import Path

import numpy as np
from PIL import Image

EXACT = ("ground.png", "roads.png")
PHOTO = "aerial.jpg"
PHOTO_QUALITY = 80
SMALL_SHARE = 4
GROUND = "ground.png"
EDGE = 128
PER_METER = 32
EDGE_REACH = 2 * PER_METER
EDGE_STEP = PER_METER // 4
LEAF_QUALITY = 88
SHARED = {"sky": 90, "textures": 80}
RELIEF_QUALITY = 85


def pack(source: Path, target: Path) -> None:
    for name in EXACT:
        picture = Image.open(source / name).convert("RGB")
        packed = target / f"{Path(name).stem}.webp"
        picture.save(packed, lossless=True, quality=80, method=4, exact=True)
        if not np.array_equal(np.asarray(picture), np.asarray(Image.open(packed).convert("RGB"))):
            raise ValueError(f"{name} changed while it was packed")
    Image.open(source / PHOTO).convert("RGB").save(target / f"{Path(PHOTO).stem}.webp", quality=PHOTO_QUALITY, method=4)
    for name in (*EXACT, PHOTO):
        picture = Image.open(source / name).convert("RGB")
        small = picture.resize((picture.width // SMALL_SHARE, picture.height // SMALL_SHARE), Image.Resampling.BOX)
        lighter = near_edges(small) if name == GROUND else small
        lighter.save(target / f"{Path(name).stem}-small.webp", lossless=name in EXACT, quality=PHOTO_QUALITY, method=4)


def near_edges(ground: Image.Image) -> Image.Image:
    from_edge = np.clip(np.asarray(ground).astype(np.int16) - EDGE, -EDGE_REACH, EDGE_REACH)
    return Image.fromarray((EDGE + np.round(from_edge / EDGE_STEP) * EDGE_STEP).astype(np.uint8))


def pack_shared(site: Path) -> None:
    for folder, quality in SHARED.items():
        for photo in sorted((site / folder).glob("*.jpg")):
            Image.open(photo).convert("RGB").save(photo.with_suffix(".webp"), quality=RELIEF_QUALITY if photo.stem.endswith("_normal") else quality, method=4)
            photo.unlink()
    for leaf in sorted((site / "textures" / "leaves").glob("*.png")):
        Image.open(leaf).save(leaf.with_suffix(".webp"), quality=LEAF_QUALITY, method=6)
        leaf.unlink()


if __name__ == "__main__":
    pack(Path(sys.argv[1]), Path(sys.argv[2]))
    pack_shared(Path(sys.argv[3]))
