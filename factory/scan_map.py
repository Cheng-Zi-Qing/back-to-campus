import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from building_scan import ROOT

WIDEST = 1000
MOST_PER_METER = 24
CELL = 0.5
LABEL_PIXELS = 46
RULER = 10
NEXT_CELL = 1.5
COLORS = np.array([[40, 60, 120], [60, 140, 190], [120, 190, 120], [230, 210, 110], [220, 120, 70], [170, 50, 90]], float)
USAGE = "usage: pnpm scan:map <school> <west,north,east,south> <picture.png outside the project>"


@dataclass(frozen=True)
class Box:
    west: float
    north: float
    east: float
    south: float

    @staticmethod
    def read(corners: str) -> "Box":
        west, north, east, south = map(float, corners.split(","))
        if west >= east or north >= south:
            raise ValueError(USAGE)
        return Box(west, north, east, south)

    @property
    def size(self) -> tuple[float, float]:
        return self.east - self.west, self.south - self.north


def scale_for(box: Box) -> int:
    return max(1, min(MOST_PER_METER, math.floor(WIDEST / max(box.size))))


def heights_of(cloud: np.ndarray, box: Box, cell: float) -> np.ndarray:
    columns, rows = (math.ceil(meters / cell) for meters in box.size)
    inside = cloud[(cloud[:, 0] >= box.west) & (cloud[:, 0] < box.east) & (cloud[:, 2] >= box.north) & (cloud[:, 2] < box.south)]
    index = ((inside[:, 2] - box.north) / cell).astype(int) * columns + ((inside[:, 0] - box.west) / cell).astype(int)
    order = np.lexsort((inside[:, 1], index))
    cells, first, count = np.unique(index[order], return_index=True, return_counts=True)
    heights = np.full(rows * columns, np.nan)
    heights[cells] = inside[order, 1][first + count // 2]
    return heights.reshape(rows, columns)


def without_pinholes(heights: np.ndarray) -> np.ndarray:
    away, nearest = ndimage.distance_transform_edt(np.isnan(heights), return_indices=True)
    return np.where(away <= NEXT_CELL, heights[tuple(nearest)], np.nan)


def picture_of(heights: np.ndarray, box: Box, per_meter: int) -> Image.Image:
    low, high = np.nanpercentile(heights, (1, 99))
    share = np.clip((np.nan_to_num(heights, nan=low) - low) / max(high - low, 1), 0, 1) * (len(COLORS) - 1)
    colors = np.stack([np.interp(share, range(len(COLORS)), COLORS[:, channel]) for channel in range(3)], axis=-1)
    colors[np.isnan(heights)] = 0
    size = tuple(round(meters * per_meter) for meters in box.size)
    return Image.fromarray(colors.astype("u1")).resize(size, Image.NEAREST)


def draw_ruler(picture: Image.Image, box: Box, per_meter: int) -> None:
    draw = ImageDraw.Draw(picture)
    for x in range(math.ceil(box.west / RULER) * RULER, math.ceil(box.east), RULER):
        across = (x - box.west) * per_meter
        draw.line([(across, 0), (across, picture.height)], fill="white")
        draw.text((across + 2, 1), str(x), fill="white")
    for z in range(math.ceil(box.north / RULER) * RULER, math.ceil(box.south), RULER):
        down = (z - box.north) * per_meter
        draw.line([(0, down), (picture.width, down)], fill="white")
        draw.text((2, down + 1), str(z), fill="white")


def draw_numbers(picture: Image.Image, heights: np.ndarray, per_meter: int) -> None:
    draw = ImageDraw.Draw(picture)
    every = max(1, round(LABEL_PIXELS / per_meter / CELL))
    for row in range(every // 2, heights.shape[0], every):
        for column in range(every // 2, heights.shape[1], every):
            if not np.isnan(heights[row, column]):
                draw.text(((column + 0.5) * CELL * per_meter, (row + 0.5) * CELL * per_meter), f"{heights[row, column]:.1f}", fill="black", stroke_width=1, stroke_fill="white", anchor="mm")


def main(school_id: str, corners: str, file: str) -> None:
    import survey
    from building_scan import aerial_part

    box, target = Box.read(corners), Path(file).resolve()
    if target.is_relative_to(ROOT):
        raise SystemExit("the aerial and the scan are not kept in the project: give a picture outside it")
    school, scope = (json.loads((ROOT / "schools" / school_id / name).read_text()) for name in ("school.json", "scope.json"))
    site = survey.Site(school, scope)
    cloud = survey.read_cloud(site, scope, ROOT / "data/raw" / school_id / "lidar.npy", survey.source_offset(school, "lidar"))
    per_meter = scale_for(box)
    heights = heights_of(cloud, box, CELL)
    if np.isnan(heights).all():
        raise SystemExit("no laser points in this box")
    drawn = picture_of(without_pinholes(heights), box, per_meter)
    aerial = aerial_part(ROOT / "public/schools" / school_id / "aerial.jpg", survey.aerial_bounds(site, scope["dataBounds"], school), (box.west, box.north, box.east, box.south), drawn.size)
    for picture in (aerial, drawn):
        draw_ruler(picture, box, per_meter)
    draw_numbers(drawn, heights, per_meter)
    sheet = Image.new("RGB", (aerial.width + drawn.width + RULER, drawn.height), "white")
    sheet.paste(aerial, (0, 0))
    sheet.paste(drawn, (aerial.width + RULER, 0))
    target.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(target)
    print(f"aerial left, middle height of each {CELL} m cell right, {per_meter} pixels per meter, a line every {RULER} m: {target}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(USAGE)
    main(*sys.argv[1:])
