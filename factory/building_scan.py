import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
MARGIN = 10
PIXELS_PER_METER = 7
LABEL_STEP = (7, 6)
RULER_STEP = 20
RELIEF_CELLS = 3
SLOPE_LIGHT = 0.75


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


def relief_picture(cloud: np.ndarray, window: Window) -> Image.Image:
    x, y, z = cloud[:, 0], cloud[:, 1], cloud[:, 2]
    inside = (x >= window.west) & (x < window.east) & (z >= window.north) & (z < window.south)
    grid = np.full(((window.south - window.north) * RELIEF_CELLS, (window.east - window.west) * RELIEF_CELLS), -np.inf)
    rows, columns = ((np.floor((value[inside] - start) * RELIEF_CELLS)).astype(int) for value, start in ((z, window.north), (x, window.west)))
    np.maximum.at(grid, (rows, columns), y[inside])
    nearest = ndimage.distance_transform_edt(np.isinf(grid), return_distances=False, return_indices=True)
    down, across = np.gradient(ndimage.uniform_filter(grid[tuple(nearest)], 2))
    light = np.clip(0.5 + SLOPE_LIGHT * (across + down) / 3, 0, 1) * 255
    size = ((window.east - window.west) * PIXELS_PER_METER, (window.south - window.north) * PIXELS_PER_METER)
    return Image.fromarray(light.astype(np.uint8)).resize(size).convert("RGB")


def building_ids(places: list[dict], wanted: str) -> list[int]:
    place = next((place for place in places if place["id"] == wanted), None)
    return [int(wanted)] if place is None else [place["osm"]["id"], *place.get("madeOf", [])]


def aerial_part(file: Path, area: dict[str, float], corners: tuple[float, float, float, float], size: tuple[int, int]) -> Image.Image:
    aerial = Image.open(file)
    across, down = aerial.width / (area["east"] - area["west"]), aerial.height / (area["south"] - area["north"])
    west, north, east, south = corners
    box = tuple(round(edge) for edge in ((west - area["west"]) * across, (north - area["north"]) * down, (east - area["west"]) * across, (south - area["north"]) * down))
    return aerial.crop(box).resize(size)


def aerial_picture(package: Path, area: dict[str, float], window: Window) -> Image.Image:
    size = ((window.east - window.west) * PIXELS_PER_METER, (window.south - window.north) * PIXELS_PER_METER)
    return aerial_part(package / "aerial.jpg", area, (window.west, window.north, window.east, window.south), size)


def draw_guides(picture: Image.Image, rings: list[list[list[float]]], window: Window) -> None:
    draw = ImageDraw.Draw(picture)
    for ring in rings:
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


def scan_building(school_id: str, wanted: str, folder: Path) -> None:
    import survey

    place = ROOT / "schools" / school_id
    school, scope = (json.loads((place / name).read_text()) for name in ("school.json", "scope.json"))
    package = ROOT / "public/schools" / school_id
    campus = json.loads((package / "map.json").read_text())
    ids = building_ids(json.loads((place / "places.json").read_text())["places"], wanted)
    rings = [building["ring"] for building in campus["buildings"] if building["id"] in ids]
    window = window_around([point for ring in rings for point in ring], MARGIN)
    cloud = survey.read_cloud(survey.Site(school, scope), scope, ROOT / "data/raw" / school_id / "lidar.npy", survey.source_offset(school, "lidar"))
    grid = highest_per_cell(cloud, window)
    folder.mkdir(parents=True, exist_ok=True)
    np.save(folder / "heights.npy", grid)
    heights, aerial = height_picture(grid), aerial_picture(package, campus["aerialMeters"], window)
    draw_heights(heights, grid)
    for name, picture in (("heights", heights), ("aerial", aerial), ("relief", relief_picture(cloud, window))):
        draw_guides(picture, rings, window)
        picture.save(folder / f"{name}.png")
    print(window)


if __name__ == "__main__":
    scan_building(sys.argv[1], sys.argv[2], Path(sys.argv[3]))
