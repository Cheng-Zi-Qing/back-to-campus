import json
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np
from photo_pose import Pose, on_plane, project
from scipy.optimize import least_squares

STARTS = 8
FOCAL_GUESSES = (0.7, 1.0)
EYE_HEIGHT = 2.0
FIRST_DISTANCE = 45.0
TYPICAL_MISS = 6.0
FEWEST_POINTS = 5


def pose_of(values: Any, size: tuple[int, int]) -> Pose:
    x, y, z, yaw, pitch, roll, focal = (float(value) for value in values)
    return Pose(eye=(x, y, z), turn=(yaw, pitch, roll), focal=focal, size=size)


def solve_from_points(points: list[dict[str, list[float]]], size: tuple[int, int]) -> tuple[Pose, list[float]]:
    if len(points) < FEWEST_POINTS:
        raise ValueError(f"at least {FEWEST_POINTS} known points are needed, got {len(points)}")
    places = [np.array(point["at"], dtype=float) for point in points]
    pixels = np.array([point["pixel"] for point in points], dtype=float)
    middle = np.mean(places, axis=0)

    def misses(values: Any) -> Any:
        pose = pose_of(values, size)
        return np.nan_to_num((np.array([project(pose, place) for place in places]) - pixels).ravel(), nan=1e4)

    def fit(yaw: float, focal: float) -> Any:
        start = [middle[0] + math.sin(yaw) * FIRST_DISTANCE, EYE_HEIGHT, middle[2] + math.cos(yaw) * FIRST_DISTANCE, yaw, 0.05, 0.0, focal * size[0]]
        return least_squares(misses, start, x_scale=[10, 1, 10, 0.1, 0.1, 0.01, 300], loss="soft_l1", f_scale=TYPICAL_MISS)

    def is_in_front(result: Any) -> bool:
        yaw, pitch = result.x[3], result.x[4]
        ahead = np.array([-math.sin(yaw) * math.cos(pitch), math.sin(pitch), -math.cos(yaw) * math.cos(pitch)])
        return result.x[6] > 0 and all(float((place - result.x[:3]) @ ahead) > 0 for place in places)

    found = [fit(turn * 2 * math.pi / STARTS, focal) for turn in range(STARTS) for focal in FOCAL_GUESSES]
    best = min((result for result in found if is_in_front(result)), key=lambda result: result.cost, default=None)
    if best is None:
        raise ValueError("no camera sees all the points from the front; check the coordinates and the pixels")
    pairs = misses(best.x).reshape(-1, 2)
    return pose_of(best.x, size), [round(float(np.hypot(*pair)), 1) for pair in pairs]


def main(file: str) -> None:
    reference = json.loads(Path(file).read_text())
    pose, misses = solve_from_points(reference["points"], tuple(reference["size"]))
    print("eye", [round(value, 2) for value in pose.eye], "heading", round(pose.turn[0], 4), "pitch", round(pose.turn[1], 4))
    for point, miss in zip(reference["points"], misses, strict=True):
        print(f"  {miss:6.1f} px  {point['name']}")
    for name, spot in reference["spots"].items():
        print(name, [round(float(value), 2) for value in on_plane(pose, spot["pixel"], axis=spot["axis"], at=spot["at"])])


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("用法：pnpm photo:measure <references 里的 json>")
    main(sys.argv[1])
