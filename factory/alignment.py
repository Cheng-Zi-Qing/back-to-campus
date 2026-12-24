import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SOURCES = ("lidar", "aerial")
PER_METER = 2
REACH_METERS = 8
BESIDE_STREETS = 30
BESIDE_WALLS = 10
STANDING = 2.5
STREETS = ("residential", "tertiary", "secondary", "primary", "unclassified")


def source_offset(school, source):
    return tuple(school.get("sourceOffsets", {}).get(source, (0, 0)))


def aerial_bounds(site, bounds, school):
    east_by, south_by = source_offset(school, "aerial")
    (west, north), (east, south) = site.local(bounds["west"], bounds["north"]), site.local(bounds["east"], bounds["south"])
    return {"west": west - east_by, "east": east - east_by, "north": north - south_by, "south": south - south_by}


def best_shift(mapped, measured, per_meter):
    reach = REACH_METERS * per_meter
    height, width = mapped.shape
    centered, field = mapped[reach:-reach, reach:-reach] - mapped.mean(), measured - measured.mean()
    steps = range(-reach, reach + 1)
    scores = np.array([[(centered * field[reach + down:height - reach + down, reach + across:width - reach + across]).mean() for across in steps] for down in steps])
    row, column = np.unravel_index(scores.argmax(), scores.shape)
    return (column - reach + peak_offset(scores[row], column)) / per_meter, (row - reach + peak_offset(scores[:, column], row)) / per_meter


def peak_offset(line, at):
    if at in (0, len(line) - 1):
        return 0
    before, peak, after = line[at - 1:at + 2]
    bend = before - 2 * peak + after
    return 0 if bend == 0 else (before - after) / (2 * bend)


def drawn(area, rings=(), lines=()):
    size = ((area["east"] - area["west"]) * PER_METER, (area["south"] - area["north"]) * PER_METER)
    image = Image.new("L", size)
    draw = ImageDraw.Draw(image)
    placed = lambda points: [((x - area["west"]) * PER_METER, (z - area["north"]) * PER_METER) for x, z in points]
    for ring in rings:
        draw.polygon(placed(ring), fill=1)
    for points, width in lines:
        draw.line(placed(points), fill=1, width=max(1, int(width * PER_METER)))
    return np.asarray(image).astype("f4")


def lidar_standing(cloud, terrain, area):
    column, row = (((cloud[:, axis] - area[edge]) * PER_METER).astype(int) for axis, edge in ((0, "west"), (2, "north")))
    is_standing = (cloud[:, 1] - terrain[np.minimum(row // PER_METER, terrain.shape[0] - 1), np.minimum(column // PER_METER, terrain.shape[1] - 1)] > STANDING) & (cloud[:, 3] != 2)
    shape = (terrain.shape[0] * PER_METER, terrain.shape[1] * PER_METER)
    cell = row * shape[1] + column
    points, standing = (np.bincount(cell[keep], minlength=shape[0] * shape[1]).reshape(shape) for keep in (slice(None), is_standing))
    return (standing > points * 0.5).astype("f4")


def aerial_barrenness(photo, held, area):
    ratio = (photo.width / (held["east"] - held["west"]), photo.height / (held["south"] - held["north"]))
    size = ((area["east"] - area["west"]) * PER_METER, (area["south"] - area["north"]) * PER_METER)
    crop = photo.transform(size, Image.AFFINE, (ratio[0] / PER_METER, 0, (area["west"] - held["west"]) * ratio[0], 0, ratio[1] / PER_METER, (area["north"] - held["north"]) * ratio[1]), Image.BILINEAR)
    red, green, blue = (np.asarray(crop)[..., channel].astype("f4") for channel in range(3))
    return (red + blue - 2 * green) / (red + green + blue + 1)


def main(school_id):
    from survey import Site, read_cloud

    root = Path(__file__).resolve().parent.parent
    school, scope = (json.loads((root / "schools" / school_id / f"{name}.json").read_text()) for name in ("school", "scope"))
    package = root / "public/schools" / school_id
    summary = json.loads((package / "map.json").read_text())
    area = summary["areaMeters"]
    site = Site(school, {**scope, "areaMeters": area})
    terrain = np.fromfile(package / "terrain.i16", "<i2").reshape(site.depth, site.width) / 100
    walls = drawn(area, rings=[building["ring"] for building in summary["buildings"]])
    roads = drawn(area, lines=[(line["points"], line["width"]) for line in summary["lines"] if line["kind"] in STREETS and not line["tunnel"]])
    beside = ndimage.binary_dilation(walls > 0, iterations=BESIDE_WALLS)
    standing = lidar_standing(read_cloud(site, scope, root / "data/raw" / school_id / "lidar.npy", source_offset(school, "lidar")), terrain, area)
    bare = aerial_barrenness(Image.open(package / "aerial.jpg").convert("RGB"), aerial_bounds(site, scope["dataBounds"], school), area)
    near_streets = ndimage.binary_dilation(roads > 0, iterations=BESIDE_STREETS)
    bare = np.where(near_streets, bare, bare[near_streets].mean())
    left_over = {"lidar": best_shift(walls, standing * beside, PER_METER), "aerial": best_shift(roads, bare, PER_METER)}
    for source, rest in left_over.items():
        total = [round(float(known + found), 2) for known, found in zip(source_offset(school, source), rest)]
        print(source, "still off by", [round(float(value), 2) for value in rest], "-> sourceOffsets", total)


if __name__ == "__main__":
    main(sys.argv[1])
