import json
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
FEWEST_POINTS = 5
EDGE_PERCENTILES = (1, 99)
DEFAULT_STEP = 2.0
USAGE = "usage: pnpm scan:slice <school> <west,north,east,south> <low,high> [step] [--wall x1,z1,x2,z2]"


@dataclass(frozen=True)
class Slice:
    west: float
    north: float
    east: float
    south: float
    low: float
    high: float


def parse_slice(corners: str, band: str) -> Slice:
    west, north, east, south = map(float, corners.split(","))
    low, high = map(float, band.split(","))
    if west >= east or north >= south or low >= high:
        raise ValueError(USAGE)
    return Slice(west, north, east, south, low, high)


def points_in(cloud: np.ndarray, area: Slice) -> np.ndarray:
    x, y, z = cloud[:, 0], cloud[:, 1], cloud[:, 2]
    return cloud[(x >= area.west) & (x < area.east) & (z >= area.north) & (z < area.south) & (y > area.low) & (y < area.high)]


def along_wall(cloud: np.ndarray, wall: tuple[float, float, float, float]) -> np.ndarray:
    corner, end = np.array(wall[:2]), np.array(wall[2:])
    across = (end - corner) / np.linalg.norm(end - corner)
    down = np.array([-across[1], across[0]])
    places = cloud[:, [0, 2]] - corner
    return np.column_stack([places @ across, cloud[:, 1], places @ down])


def edges_by_row(cloud: np.ndarray, area: Slice, step: float) -> list[tuple[float, float, float, int]]:
    points = points_in(cloud, area)
    strips = [(north + step / 2, points[(points[:, 2] >= north) & (points[:, 2] < north + step), 0]) for north in np.arange(area.north, area.south, step)]
    return [(middle, *np.percentile(xs, EDGE_PERCENTILES), len(xs)) if len(xs) >= FEWEST_POINTS else (middle, np.nan, np.nan, 0) for middle, xs in strips]


def height_rows(cloud: np.ndarray, area: Slice, step: float) -> list[list[float]]:
    points = points_in(cloud, area)
    cell = lambda west, north: points[(points[:, 0] >= west) & (points[:, 0] < west + step) & (points[:, 2] >= north) & (points[:, 2] < north + step), 1]
    middle = lambda heights: float(np.median(heights)) if len(heights) else np.nan
    return [[middle(cell(west, north)) for west in np.arange(area.west, area.east, step)] for north in np.arange(area.north, area.south, step)]


def turned(cloud: np.ndarray, area: Slice) -> tuple[np.ndarray, Slice]:
    return cloud[:, [2, 1, 0]], Slice(area.north, area.west, area.south, area.east, area.low, area.high)


def show_edges(title: str, rows: list[tuple[float, float, float, int]]) -> None:
    print(title)
    for middle, first, last, count in rows:
        print(f"  {middle:8.1f}  {first:8.1f} .. {last:8.1f}  {count} points" if count else f"  {middle:8.1f}  -")


def main(school_id: str, corners: str, band: str, step: float, wall: str | None) -> None:
    import survey

    place = ROOT / "schools" / school_id
    school, scope = (json.loads((place / name).read_text()) for name in ("school.json", "scope.json"))
    cloud = survey.read_cloud(survey.Site(school, scope), scope, ROOT / "data/raw" / school_id / "lidar.npy", survey.source_offset(school, "lidar"))
    area = parse_slice(corners, band)
    if wall:
        cloud = along_wall(cloud, tuple(map(float, wall.split(","))))
        print("x and z count from the first point of the wall: x along it, z to the right of it")
    near = points_in(cloud, area)
    print("heights between the two levels, west to east, one row per z")
    print("z \\ x   " + "".join(f"{west:7.1f}" for west in np.arange(area.west, area.east, step)))
    for north, row in zip(np.arange(area.north, area.south, step), height_rows(near, area, step)):
        print(f"{north:7.1f} " + "".join("      -" if np.isnan(height) else f"{height:7.1f}" for height in row))
    show_edges("west and east edge for each z", edges_by_row(near, area, step))
    show_edges("north and south edge for each x", edges_by_row(*turned(near, area), step))


if __name__ == "__main__":
    has_wall = len(sys.argv) > 2 and sys.argv[-2] == "--wall"
    plain = sys.argv[1:-2] if has_wall else sys.argv[1:]
    if len(plain) not in (3, 4):
        raise SystemExit(USAGE)
    main(*plain[:3], float(plain[3]) if len(plain) == 4 else DEFAULT_STEP, sys.argv[-1] if has_wall else None)
