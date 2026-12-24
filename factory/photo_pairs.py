import json
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageOps

from facade_photos import best_entry, directory_entries, fetch, photo_of

STAND_BACK = 45
LOOK_UP = 0.22
PHOTO, VIEW = (400, 300), (490, 300)
PER_ROW = 2


def viewpoint(building):
    xs, zs = zip(*building["ring"])
    x, z = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    street_x, street_z = building["street"] or (x, z + 1)
    away = math.hypot(street_x - x, street_z - z) or 1
    reach = max(max(xs) - min(xs), max(zs) - min(zs)) / 2 + STAND_BACK
    toward_x, toward_z = (street_x - x) / away, (street_z - z) / away
    return round(x + toward_x * reach, 1), round(z + toward_z * reach, 1), round(math.atan2(toward_x, toward_z), 3), LOOK_UP


def paired(rows):
    width = PHOTO[0] + VIEW[0]
    page = Image.new("RGB", (width * PER_ROW, PHOTO[1] * math.ceil(len(rows) / PER_ROW)), "white")
    for index, (photo, view) in enumerate(rows):
        left, top = index % PER_ROW * width, index // PER_ROW * PHOTO[1]
        page.paste(ImageOps.contain(photo, PHOTO), (left, top))
        page.paste(ImageOps.contain(view, VIEW), (left + PHOTO[0], top))
    return page


def main(school_id, folder, *names):
    root = Path(__file__).resolve().parent.parent
    directory = json.loads((root / "schools" / school_id / "school.json").read_text())["buildingDirectory"]
    buildings = {building["name"]: building for building in json.loads((root / "public/schools" / school_id / "map.json").read_text())["buildings"]}
    kept, target = root / "data/raw/facades" / school_id, Path(folder).resolve()
    kept.mkdir(parents=True, exist_ok=True)
    target.mkdir(parents=True, exist_ok=True)
    entries = directory_entries(fetch(directory["index"]).decode(), directory["link"])
    found = [(name, best_entry(name, entries)) for name in names]
    print("no photo:", [name for name, entry in found if entry is None])
    known = [(name, photo_of(entry[0], directory["photo"], kept)) for name, entry in found if entry is not None]
    poses = [f"view{index}=" + ",".join(map(str, viewpoint(buildings[name]))) for index, (name, _) in enumerate(known)]
    subprocess.run(["pnpm", "-s", "shots", str(target), "day", *poses], cwd=root, check=True)
    opened = lambda path: Image.open(path).convert("RGB")
    paired([(opened(photo), opened(target / f"view{index}.png")) for index, (_, photo) in enumerate(known)]).save(target / "pairs.png")


if __name__ == "__main__":
    main(*sys.argv[1:])
