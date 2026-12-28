import json
import sys
from itertools import combinations
from pathlib import Path

import numpy as np

USAGE = "usage: photo:plane <json>, see docs/BUILDING.md, 'When the camera cannot be solved'"
FEWEST_MARKS = 4
FLATTEST_TRIANGLE = 0.05
WRONG_MISS_METERS = 0.25


def spread(places: np.ndarray) -> np.ndarray:
    middle, reach = places.mean(axis=0), places.std(axis=0).max() or 1.0
    return np.array([[1 / reach, 0, -middle[0] / reach], [0, 1 / reach, -middle[1] / reach], [0, 0, 1]])


def moved(plane: np.ndarray, places: np.ndarray) -> np.ndarray:
    found = np.column_stack([places, np.ones(len(places))]) @ plane.T
    return found[:, :2] / found[:, 2:]


def is_wide(corners: tuple[np.ndarray, ...]) -> bool:
    return all(abs(np.linalg.det(np.array([b - a, c - a]))) > FLATTEST_TRIANGLE for a, b, c in combinations(corners, 3))


def fixes_wall(places: np.ndarray) -> bool:
    return any(is_wide(corners) for corners in combinations(places / (np.ptp(places, axis=0).max() or 1.0), FEWEST_MARKS))


def plane_of(marks: list[dict]) -> np.ndarray:
    if len(marks) < FEWEST_MARKS:
        raise ValueError(f"a wall needs {FEWEST_MARKS} marks, not {len(marks)}")
    pixels, places = (np.array([mark[key] for mark in marks], float) for key in ("pixel", "at"))
    if not fixes_wall(pixels):
        raise ValueError("the marks do not fix the wall: four are needed of which no three lie on one line")
    from_pixels, from_places = spread(pixels), spread(places)
    rows = [row for (u, v), (x, y) in zip(moved(from_pixels, pixels), moved(from_places, places), strict=True)
            for row in ([u, v, 1, 0, 0, 0, -x * u, -x * v, -x], [0, 0, 0, u, v, 1, -y * u, -y * v, -y])]
    directions = np.linalg.svd(np.array(rows))[2]
    return np.linalg.inv(from_places) @ directions[-1].reshape(3, 3) @ from_pixels


def read_wall(wall: dict) -> dict[str, np.ndarray]:
    plane = plane_of(wall["marks"])
    return {name: moved(plane, np.array(pixels, float)) for name, pixels in wall["read"].items()}


def worst_miss(marks: list[dict]) -> float | None:
    if len(marks) <= FEWEST_MARKS:
        return None
    found = moved(plane_of(marks), np.array([mark["pixel"] for mark in marks], float))
    return float(np.hypot(*(found - np.array([mark["at"] for mark in marks], float)).T).max())


def tell_wall(wall: dict) -> bool:
    miss = worst_miss(wall["marks"])
    is_wrong = miss is not None and miss > WRONG_MISS_METERS
    doubt = "NOT CHECKED, add a fifth mark" if miss is None else f"the marks agree within {miss:.2f} m{', WRONG MARK?' if is_wrong else ''}"
    print(f"{wall['name']}: {doubt}; along the wall, height")
    for name, spots in read_wall(wall).items():
        print(f"  {name}: {' | '.join(f'{along:.2f}, {height:.2f}' for along, height in spots)}")
    return is_wrong


def main(file: str) -> int:
    return 1 if any([tell_wall(wall) for wall in json.loads(Path(file).read_text())["walls"]]) else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(USAGE)
    sys.exit(main(sys.argv[1]))
