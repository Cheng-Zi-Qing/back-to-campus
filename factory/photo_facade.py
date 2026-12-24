import math
from typing import Any

import numpy as np
from numpy.typing import NDArray
from scipy.ndimage import gaussian_filter1d, map_coordinates

from photo_pose import Pose, basis

Image = NDArray[np.float64]
SCALE = 150
FRONT_PLANES = {
    "pierFront": {"out": 0.0, "along": (-2.6, 0.0), "height": (6.3, 13.65)},
    "beltFront": {"out": 0.2, "along": (-6.9, 0.2), "height": (5.345, 5.742)},
    "baseFront": {"out": 0.0, "along": (-7.36, 0.0), "height": (0.433, 5.2)},
    "atticFront": {"out": 0.0, "along": (-11.2, 0.0), "height": (15.9, 18.15)},
    "parapetFront": {"out": 0.0, "along": (-11.2, 0.0), "height": (18.93, 19.57)},
    "plinthFront": {"out": 0.12, "along": (-2.7, 0.12), "height": (5.76, 6.18)},
}
SIDE_PLANES = {
    "pierSide": {"out": 0.0, "along": (0.0, -3.46), "height": (6.3, 13.65)},
    "beltSide": {"out": 0.2, "along": (0.2, -3.6), "height": (5.345, 5.742)},
    "atticSide": {"out": 0.0, "along": (0.0, -3.36), "height": (15.9, 18.15)},
    "parapetSide": {"out": 0.0, "along": (0.0, -3.36), "height": (18.93, 19.57)},
    "plinthSide": {"out": 0.12, "along": (0.12, -3.5), "height": (5.76, 6.18)},
}
COLUMNS = {"column": (-6.38, -0.58), "columnSide": (0.47, -4.22)}
COLUMN = {"radius": (0.44, 0.388), "height": (6.5, 12.78), "half": math.radians(70)}


def project_all(pose: Pose, points: Image) -> tuple[Image, Image]:
    right, up, ahead = basis(pose)
    offset = points - np.array(pose.eye)
    scale = pose.focal / (offset @ ahead)
    return pose.size[0] / 2 + (offset @ right) * scale, pose.size[1] / 2 - (offset @ up) * scale


def sample(photo: Image, pose: Pose, points: Image) -> Image:
    x, y = project_all(pose, points)
    return np.dstack([map_coordinates(photo[..., channel], [y, x], order=3, mode="nearest") for channel in range(3)]).clip(0, 255)


def plane_points(plan: dict[str, Any], is_front: bool) -> Image:
    (start, stop), (low, high) = plan["along"], plan["height"]
    along = np.linspace(start, stop, round(abs(stop - start) * SCALE))
    height = np.linspace(high, low, round((high - low) * SCALE))
    across, level = np.meshgrid(along, height)
    out = np.full_like(across, plan["out"])
    return np.dstack([across, level, out] if is_front else [out, level, across])


def column_points(pose: Pose, center: tuple[float, float]) -> Image:
    x, z = center
    (low, high), (bottom, top) = COLUMN["height"], COLUMN["radius"]
    toward = math.atan2(pose.eye[0] - x, pose.eye[2] - z)
    turns = toward + np.linspace(-COLUMN["half"], COLUMN["half"], round(2 * COLUMN["half"] * bottom * SCALE * 1.4))
    turn, height = np.meshgrid(turns, np.linspace(high, low, round((high - low) * SCALE)))
    radius = bottom - (bottom - top) * np.maximum(0, ((height - 6.42) / (13.28 - 6.42) - 0.33) / 0.67) ** 1.6
    return np.dstack([x + radius * np.sin(turn), height, z + radius * np.cos(turn)])


def facade_sheets(photo: Image, pose: Pose, overall: Image) -> dict[str, Image]:
    sheets: dict[str, Image] = {}
    for planes, is_front, lead in ((FRONT_PLANES, True, "pierFront"), (SIDE_PLANES, False, "pierSide")):
        flat = {name: sample(photo, pose, plane_points(plan, is_front)) for name, plan in planes.items()}
        gain = overall / np.median(flat[lead].reshape(-1, 3), axis=0)
        sheets |= {name: (sheet * gain).clip(0, 255) for name, sheet in flat.items()}
    return sheets | {name: evenly_lit(sample(photo, pose, column_points(pose, center)), overall) for name, center in COLUMNS.items()}


def evenly_lit(shaft: Image, overall: Image) -> Image:
    shading = gaussian_filter1d(np.median(shaft, axis=0), 5, axis=0, mode="nearest")
    return np.asarray((shaft / shading * overall).clip(0, 255))
