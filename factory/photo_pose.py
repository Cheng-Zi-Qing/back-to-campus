import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import numpy as np
from numpy.typing import NDArray
from scipy.optimize import least_squares

Vector = NDArray[np.float64]
Axis = Literal["x", "y", "z"]
AXES: dict[Axis, int] = {"x": 0, "y": 1, "z": 2}
FIRST_GUESS = (30.0, 1.6, 40.0, math.radians(43), math.radians(12), 0.0)
FIRST_LEVEL = 13.0


@dataclass(frozen=True)
class Pose:
    eye: tuple[float, float, float]
    turn: tuple[float, float, float]
    focal: float
    size: tuple[int, int]


def basis(pose: Pose) -> tuple[Vector, Vector, Vector]:
    yaw, pitch, roll = pose.turn
    level = np.array([math.cos(yaw), 0.0, -math.sin(yaw)])
    ahead = np.array([-math.sin(yaw) * math.cos(pitch), math.sin(pitch), -math.cos(yaw) * math.cos(pitch)])
    above = np.cross(level, ahead)
    right = level * math.cos(roll) + above * math.sin(roll)
    return right, np.cross(right, ahead), ahead


def project(pose: Pose, point: Vector) -> Vector:
    right, up, ahead = basis(pose)
    offset = point - np.array(pose.eye)
    scale = pose.focal / float(offset @ ahead)
    return np.array([pose.size[0] / 2 + float(offset @ right) * scale, pose.size[1] / 2 - float(offset @ up) * scale])


def on_plane(pose: Pose, pixel: list[float], *, axis: Axis, at: float) -> Vector:
    right, up, ahead = basis(pose)
    ray = ahead + right * (pixel[0] - pose.size[0] / 2) / pose.focal + up * (pose.size[1] / 2 - pixel[1]) / pose.focal
    eye = np.array(pose.eye)
    index = AXES[axis]
    return np.asarray(eye + ray * (at - eye[index]) / ray[index])


def solve_pose(reference: dict[str, Any]) -> tuple[Pose, float]:
    levels = reference["levels"]
    unknown = [index for index, level in enumerate(levels) if level["height"] is None]

    def pose_of(values: Vector) -> Pose:
        x, y, z, yaw, pitch, roll = (float(value) for value in values[:6])
        return Pose(eye=(x, y, z), turn=(yaw, pitch, roll), focal=reference["focal"], size=tuple(reference["size"]))

    def misses(values: Vector) -> Vector:
        pose = pose_of(values)
        found: list[float] = []
        for index, level in enumerate(levels):
            height = level["height"] if level["height"] is not None else float(values[6 + unknown.index(index)])
            for side, axis in (("front", "z"), ("side", "x")):
                for pixel in level.get(side, []):
                    spot = on_plane(pose, pixel, axis=axis, at=0.0)
                    found.append(float(project(pose, np.array([spot[0], height, spot[2]]))[1]) - pixel[1])
        for pixel in reference["corner"]:
            height = on_plane(pose, pixel, axis="z", at=0.0)[1]
            found.append(float(project(pose, np.array([0.0, height, 0.0]))[0]) - pixel[0])
        return np.array(found)

    start = np.array([*FIRST_GUESS, *[FIRST_LEVEL] * len(unknown)])
    result = least_squares(misses, start, x_scale=np.array([10, 1, 10, 0.1, 0.1, 0.01, *[1] * len(unknown)]), loss="soft_l1")
    return pose_of(result.x), float(np.sqrt(np.mean(misses(result.x) ** 2)))


def measure(reference: dict[str, Any], pose: Pose) -> dict[str, list[float]]:
    return {
        name: [round(float(value), 3) for value in on_plane(pose, spot["pixel"], axis=spot["axis"], at=spot["at"])]
        for name, spot in reference["measure"].items()
    }


def solve_reference(reference: dict[str, Any]) -> dict[str, Any]:
    pose, error = solve_pose(reference)
    solved = {"eye": [round(value, 3) for value in pose.eye], "turn": [round(value, 5) for value in pose.turn], "errorPixels": round(error, 2)}
    return {**reference, "solved": solved, "measured": measure(reference, pose)}


def main(source: Path) -> None:
    lines = solve_reference(json.loads(source.read_text()))
    source.write_text(json.dumps(lines, ensure_ascii=False, indent=2) + "\n")
    sys.stdout.write(json.dumps({"solved": lines["solved"], "measured": lines["measured"]}, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
