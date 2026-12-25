import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HARD = 136
OFF_ROAD = 120


def walkable_paving(ground, rings, area):
    width, depth = (int(np.ceil(area[far] - area[near])) for near, far in (("west", "east"), ("north", "south")))
    per_meter = ground.shape[1] // width
    middles = ground[per_meter // 2 :: per_meter, per_meter // 2 :: per_meter][:depth, :width]
    halls = Image.new("L", (width, depth))
    pen = ImageDraw.Draw(halls)
    for ring in rings:
        pen.polygon([(x - area["west"], z - area["north"]) for x, z in ring], fill=1)
    return (middles[..., 0] > HARD) & (middles[..., 1] < OFF_ROAD) & (np.asarray(halls) == 0)


if __name__ == "__main__":
    Image.MAX_IMAGE_PIXELS = None
    folder = Path("public/schools") / sys.argv[1]
    school_map = json.loads((folder / "map.json").read_text())
    ground = np.asarray(Image.open(folder / "ground.png").convert("RGB"))
    paving = walkable_paving(ground, [building["ring"] for building in school_map["buildings"]], school_map["areaMeters"])
    Path(sys.argv[2]).write_bytes(paving.astype("u1").tobytes())
