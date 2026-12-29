import sys
from pathlib import Path

import numpy as np
from PIL import Image

WAYS = ("walks", "roads", "rails")
EDGE = 128
MOST_LOST = 0.04


def lost_ways(whole: Image.Image, small: Image.Image) -> dict[str, float]:
    seen = small.convert("RGB").resize(whole.size, Image.Resampling.BILINEAR)
    shares = {}
    for way, true_edge, seen_edge in zip(WAYS, whole.convert("RGB").split(), seen.split()):
        is_way = np.asarray(true_edge) > EDGE
        lost = is_way & (np.asarray(seen_edge) <= EDGE)
        shares[way] = float(lost.sum() / max(1, is_way.sum()))
    return shares


def faults(shares: dict[str, float]) -> list[str]:
    return [f"{share:.1%} of the {way} turn to lawn in the small ground picture, at most {MOST_LOST:.0%}" for way, share in shares.items() if share > MOST_LOST]


if __name__ == "__main__":
    Image.MAX_IMAGE_PIXELS = None
    shares = lost_ways(Image.open(Path(sys.argv[1], "ground.png")), Image.open(Path(sys.argv[2], "ground-small.webp")))
    print(", ".join(f"{way} lost {share:.1%}" for way, share in shares.items()))
    found = faults(shares)
    for fault in found:
        print(f"  FAULT {fault}")
    print("NOT PASSED" if found else "PASSED")
    sys.exit(1 if found else 0)
