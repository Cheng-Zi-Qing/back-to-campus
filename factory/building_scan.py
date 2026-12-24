import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
MARGIN = 10
PIXELS_PER_METER = 7
LABEL_STEP = (7, 6)
RULER_STEP = 20


@dataclass(frozen=True)
class Window:
    west: int
    east: int
    north: int
    south: int


def window_around(ring: list[list[float]], margin: int) -> Window:
    xs, zs = [point[0] for point in ring], [point[1] for point in ring]
    return Window(west=math.floor(min(xs)) - margin, east=math.ceil(max(xs)) + margin, north=math.floor(min(zs)) - margin, south=math.ceil(max(zs)) + margin)


def highest_per_cell(cloud: np.ndarray, window: Window) -> np.ndarray:
    x, y, z = cloud[:, 0], cloud[:, 1], cloud[:, 2]
    inside = (x >= window.west) & (x < window.east) & (z >= window.north) & (z < window.south)
    grid = np.full((window.south - window.north, window.east - window.west), -np.inf)
    rows, columns = np.floor(z[inside] - window.north).astype(int), np.floor(x[inside] - window.west).astype(int)
    np.maximum.at(grid, (rows, columns), y[inside])
    return np.where(np.isinf(grid), np.nan, grid)


def height_picture(grid: np.ndarray) -> Image.Image:
    low, high = np.nanpercentile(grid, [2, 99.5])
    share = np.clip((np.nan_to_num(grid, nan=low) - low) / max(high - low, 1), 0, 1)
    colors = np.dstack([share, 1 - np.abs(share - 0.5) * 2, 1 - share]) * 255
    return Image.fromarray(colors.astype(np.uint8)).resize((grid.shape[1] * PIXELS_PER_METER, grid.shape[0] * PIXELS_PER_METER), Image.Resampling.NEAREST)


def aerial_picture(package: Path, area: dict[str, float], window: Window) -> Image.Image:
    aerial = Image.open(package / "aerial.jpg")
    across, down = aerial.width / (area["east"] - area["west"]), aerial.height / (area["south"] - area["north"])
    box = (int((window.west - area["west"]) * across), int((window.north - area["north"]) * down), int((window.east - area["west"]) * across), int((window.south - area["north"]) * down))
    return aerial.crop(box).resize(((window.east - window.west) * PIXELS_PER_METER, (window.south - window.north) * PIXELS_PER_METER))


def draw_guides(picture: Image.Image, ring: list[list[float]], window: Window) -> None:
    draw = ImageDraw.Draw(picture)
    draw.line([((x - window.west) * PIXELS_PER_METER, (z - window.north) * PIXELS_PER_METER) for x, z in [*ring, ring[0]]], fill="cyan", width=2)
    for x in range(math.ceil(window.west / RULER_STEP) * RULER_STEP, window.east, RULER_STEP):
        draw.text(((x - window.west) * PIXELS_PER_METER, 2), str(x), fill="yellow")
    for z in range(math.ceil(window.north / RULER_STEP) * RULER_STEP, window.south, RULER_STEP):
        draw.text((2, (z - window.north) * PIXELS_PER_METER), str(z), fill="yellow")


def draw_heights(picture: Image.Image, grid: np.ndarray) -> None:
    draw = ImageDraw.Draw(picture)
    for column in range(2, grid.shape[1], LABEL_STEP[0]):
        for row in range(2, grid.shape[0], LABEL_STEP[1]):
            if not np.isnan(grid[row, column]):
                draw.text((column * PIXELS_PER_METER, row * PIXELS_PER_METER), f"{grid[row, column]:.1f}", fill="black")


def scan_building(school_id: str, building_id: int, folder: Path) -> None:
    import survey

    place = ROOT / "schools" / school_id
    school, scope = (json.loads((place / name).read_text()) for name in ("school.json", "scope.json"))
    package = ROOT / "public/schools" / school_id
    campus = json.loads((package / "map.json").read_text())
    ring = next(building["ring"] for building in campus["buildings"] if building["id"] == building_id)
    window = window_around(ring, MARGIN)
    cloud = survey.read_cloud(survey.Site(school, scope), scope, ROOT / "data/raw" / school_id / "lidar.npy", survey.source_offset(school, "lidar"))
    grid = highest_per_cell(cloud, window)
    folder.mkdir(parents=True, exist_ok=True)
    np.save(folder / "heights.npy", grid)
    heights, aerial = height_picture(grid), aerial_picture(package, campus["aerialMeters"], window)
    draw_heights(heights, grid)
    for name, picture in (("heights", heights), ("aerial", aerial)):
        draw_guides(picture, ring, window)
        picture.save(folder / f"{name}.png")
    print(window)


if __name__ == "__main__":
    scan_building(sys.argv[1], int(sys.argv[2]), Path(sys.argv[3]))
