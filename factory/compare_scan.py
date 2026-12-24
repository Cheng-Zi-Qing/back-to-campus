import json
import sys
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from building_scan import ROOT, Window, aerial_picture

NOTHING = -999
TOLERANCE = 0.6
SMALLEST = 12
FLATTEST = 0.35
FEWEST_POINTS = 6
THIN_CORE = 0.15
SURE = (2, 6, 17)
PIXELS_PER_METER = 7
MISSING, EXTRA = "missing", "extra"


@dataclass(frozen=True)
class Difference:
    kind: str
    x: float
    z: float
    area: int
    scanned: float
    modelled: float
    is_thin: bool


def cells_of(cloud, window):
    x, z = cloud[:, 0], cloud[:, 2]
    inside = (x >= window.west) & (x < window.east) & (z >= window.north) & (z < window.south)
    rows, columns = np.floor(z[inside] - window.north).astype(int), np.floor(x[inside] - window.west).astype(int)
    return cloud[inside], (rows, columns), (window.south - window.north, window.east - window.west)


def solid_tops(cloud, window):
    points, cells, shape = cells_of(cloud, window)
    sure = np.isin(points[:, 3], SURE)
    top = np.full(shape, -np.inf)
    np.maximum.at(top, tuple(c[sure] for c in cells), points[sure, 1])
    loose = ~sure & (points[:, 3] == 1)
    count, total, squares = (np.zeros(shape) for _ in range(3))
    loose_cells, heights = tuple(c[loose] for c in cells), points[loose, 1]
    for grid, values in ((count, 1), (total, heights), (squares, heights**2)):
        np.add.at(grid, loose_cells, values)
    around = [ndimage.uniform_filter(grid, 3, mode="constant") * 9 for grid in (count, total, squares)]
    number = np.maximum(around[0], 1)
    mean = around[1] / number
    spread = np.sqrt(np.maximum(around[2] / number - mean**2, 0))
    is_flat = (around[0] >= FEWEST_POINTS) & (spread < FLATTEST) & (count > 0)
    top = np.where(is_flat, np.maximum(top, total / np.maximum(count, 1)), top)
    highest_loose = np.full(shape, -np.inf)
    np.maximum.at(highest_loose, loose_cells, heights)
    is_unclear = highest_loose > top + TOLERANCE
    return np.where(np.isinf(top) | is_unclear, np.nan, top)


def model_range(model, per_meter):
    wide = per_meter + 2
    reach = {"size": wide, "mode": "nearest"}
    known = np.where(model == NOTHING, np.nan, model)
    middle = slice(per_meter // 2, None, per_meter)
    return tuple(measure(np.nan_to_num(known, nan=fill), **reach)[middle, middle] for measure, fill in ((ndimage.minimum_filter, 9999), (ndimage.maximum_filter, NOTHING)))


def is_thin(cells):
    core = ndimage.binary_erosion(cells, structure=np.ones((3, 3)))
    return bool(core.sum() < THIN_CORE * cells.sum())


def differences(scanned, model, per_meter, window):
    low, high = model_range(model, per_meter)
    with np.errstate(invalid="ignore"):
        wrong = {MISSING: scanned > high + TOLERANCE, EXTRA: scanned < low - TOLERANCE}
    found = []
    for kind, cells in wrong.items():
        groups, count = ndimage.label(cells, structure=np.ones((3, 3)))
        for number in range(1, count + 1):
            rows, columns = np.nonzero(groups == number)
            if len(rows) < SMALLEST:
                continue
            nearest = np.argmin((rows - rows.mean()) ** 2 + (columns - columns.mean()) ** 2)
            modelled = high if kind == MISSING else low
            found.append(Difference(kind, window.west + int(columns[nearest]) + 0.5, window.north + int(rows[nearest]) + 0.5, len(rows), round(float(np.median(scanned[rows, columns])), 1), round(float(np.median(modelled[rows, columns])), 1), is_thin(groups == number)))
    return sorted(found, key=lambda difference: -difference.area * abs(difference.scanned - difference.modelled))


def is_river_level(difference, water_level):
    return difference.kind == EXTRA and abs(difference.modelled - water_level) < 0.2


def explained(difference, exceptions):
    return next((entry["reason"] for entry in exceptions if entry["west"] <= difference.x <= entry["east"] and entry["north"] <= difference.z <= entry["south"]), None)


def picture_of(grid, low, high):
    share = np.clip((np.nan_to_num(grid, nan=low) - low) / max(high - low, 1), 0, 1)
    colors = np.dstack([share, 1 - np.abs(share - 0.5) * 2, 1 - share]) * 255 * ~np.isnan(grid)[..., None]
    return Image.fromarray(colors.astype(np.uint8)).resize((grid.shape[1] * PIXELS_PER_METER, grid.shape[0] * PIXELS_PER_METER), Image.Resampling.NEAREST)


def save_picture(path, panes, found, window):
    page = Image.new("RGB", (sum(pane.width for pane in panes) + 10 * (len(panes) - 1), panes[0].height), "white")
    for index, pane in enumerate(panes):
        draw = ImageDraw.Draw(pane)
        for number, difference in enumerate(found, 1):
            x, y = (difference.x - window.west) * PIXELS_PER_METER, (difference.z - window.north) * PIXELS_PER_METER
            draw.ellipse((x - 9, y - 9, x + 9, y + 9), fill="white", outline="black")
            draw.text((x - 4, y - 6), str(number), fill="black")
        page.paste(pane, (index * (pane.width + 10), 0))
    page.save(path, quality=85)


def main(school_id, model_path, folder):
    import survey

    raw = ROOT / "data/raw" / school_id / "lidar.npy"
    if not raw.exists():
        print(json.dumps({"skipped": f"no laser scan on this computer ({raw.relative_to(ROOT)}); pnpm school {school_id} with a full build downloads it"}))
        return
    place, package = ROOT / "schools" / school_id, ROOT / "public/schools" / school_id
    school, scope = (json.loads((place / name).read_text()) for name in ("school.json", "scope.json"))
    given = json.loads(Path(model_path).read_text())
    window, per_meter = Window(**given["patch"]), given["cellsPerMeter"]
    model = np.array(given["heights"], dtype="f4").reshape((window.south - window.north) * per_meter, -1)
    cloud = survey.read_cloud(survey.Site(school, scope), scope, raw, survey.source_offset(school, "lidar"))
    scanned = solid_tops(cloud, window)
    campus = json.loads((package / "map.json").read_text())
    found = [difference for difference in differences(scanned, model, per_meter, window) if not is_river_level(difference, campus["waterLevel"])]
    known = np.where(model == NOTHING, np.nan, model)[per_meter // 2 :: per_meter, per_meter // 2 :: per_meter]
    low, high = np.nanpercentile(scanned, [1, 99])
    aerial = aerial_picture(package, campus["aerialMeters"], window)
    save_picture(Path(folder) / "scan.jpg", [picture_of(scanned, low, high), picture_of(known, low, high), aerial], found, window)
    print(json.dumps({"differences": [{**asdict(difference), "reason": explained(difference, school.get("scanExceptions", []))} for difference in found]}, ensure_ascii=False))


if __name__ == "__main__":
    main(*sys.argv[1:])
