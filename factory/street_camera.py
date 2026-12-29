import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from scipy.optimize import least_squares

SCREEN = (1512, 781)
FEWEST_CORNERS = 3
EYE_HEIGHT = 2.5
PIN_ERROR_METERS = 6.0
TYPICAL_MISS = 6.0
WRONG_MISS = 40.0
BEHIND_PIXELS = 1e4
LEAST_HEIGHT_SPREAD = 3.0
LEAST_WIDTH_SPREAD = 5.0

Place = tuple[float, float, float]
Spot = tuple[float, float]


@dataclass(frozen=True)
class Sight:
    heading: float
    pitch: float
    fov: float
    size: tuple[int, int] = SCREEN

    @property
    def focal(self) -> float:
        return self.size[1] / 2 / math.tan(math.radians(self.fov) / 2)


@dataclass(frozen=True)
class Known:
    sight: Sight
    pixel: Spot
    at: Place


def project(eye: Place, sight: Sight, place: Place) -> Spot:
    heading, pitch = math.radians(sight.heading), math.radians(sight.pitch)
    east, up, south = (there - here for there, here in zip(place, eye, strict=True))
    right = east * math.cos(heading) + south * math.sin(heading)
    ahead = east * math.sin(heading) - south * math.cos(heading)
    depth = ahead * math.cos(pitch) + up * math.sin(pitch)
    if depth <= 0:
        return (BEHIND_PIXELS, BEHIND_PIXELS)
    rise = up * math.cos(pitch) - ahead * math.sin(pitch)
    return (sight.size[0] / 2 + sight.focal * right / depth, sight.size[1] / 2 - sight.focal * rise / depth)


def stand(corners: list[Known], pin: Spot) -> tuple[Place, list[float]]:
    if len(corners) < FEWEST_CORNERS:
        raise ValueError(f"at least {FEWEST_CORNERS} known corners are needed, got {len(corners)}")

    def misses(eye: Any) -> list[float]:
        return [seen - marked for corner in corners for seen, marked in zip(project(tuple(eye), corner.sight, corner.at), corner.pixel, strict=True)]

    def pulls(eye: Any) -> list[float]:
        return [*misses(eye), (eye[0] - pin[0]) * TYPICAL_MISS / PIN_ERROR_METERS, (eye[2] - pin[1]) * TYPICAL_MISS / PIN_ERROR_METERS]

    ground = min(corner.at[1] for corner in corners)
    found = least_squares(pulls, [pin[0], ground + EYE_HEIGHT, pin[1]], loss="soft_l1", f_scale=TYPICAL_MISS)
    eye = (float(found.x[0]), float(found.x[1]), float(found.x[2]))
    flat = misses(eye)
    return eye, [round(math.hypot(*flat[index : index + 2]), 1) for index in range(0, len(flat), 2)]


def loose_sides(corners: list[Known]) -> list[str]:
    heights = [corner.at[1] for corner in corners]
    width = max(math.dist((one.at[0], one.at[2]), (other.at[0], other.at[2])) for one in corners for other in corners)
    return [side for side, is_loose in (("height", max(heights) - min(heights) < LEAST_HEIGHT_SPREAD), ("width", width < LEAST_WIDTH_SPREAD)) if is_loose]


def ray(sight: Sight, pixel: Spot) -> Place:
    pitch, heading = math.radians(sight.pitch), math.radians(sight.heading)
    right, rise = pixel[0] - sight.size[0] / 2, sight.size[1] / 2 - pixel[1]
    ahead = sight.focal * math.cos(pitch) - rise * math.sin(pitch)
    up = sight.focal * math.sin(pitch) + rise * math.cos(pitch)
    return (right * math.cos(heading) + ahead * math.sin(heading), up, right * math.sin(heading) - ahead * math.cos(heading))


def on_wall(eye: Place, sight: Sight, ends: tuple[Spot, Spot], pixel: Spot) -> Spot | None:
    return wall_spot(eye, ray(sight, pixel), ends)


def wall_spot(eye: Place, toward: Place, ends: tuple[Spot, Spot]) -> Spot | None:
    (left_x, left_z), (right_x, right_z) = ends
    length = math.dist(*ends)
    along_x, along_z = (right_x - left_x) / length, (right_z - left_z) / length
    east, up, south = toward
    across = along_z * east - along_x * south
    if abs(across) < 1e-9:
        return None
    reach = (along_z * (left_x - eye[0]) - along_x * (left_z - eye[2])) / across
    if reach <= 0:
        return None
    x, z = eye[0] + reach * east, eye[2] + reach * south
    return ((x - left_x) * along_x + (z - left_z) * along_z, eye[1] + reach * up)


def on_ground(eye: Place, sight: Sight, level: float, pixel: Spot) -> Spot | None:
    return ground_spot(eye, ray(sight, pixel), level)


def ground_spot(eye: Place, toward: Place, level: float) -> Spot | None:
    east, up, south = toward
    if up * (level - eye[1]) <= 0:
        return None
    reach = (level - eye[1]) / up
    return (eye[0] + reach * east, eye[2] + reach * south)


def sights_in(record: dict[str, Any]) -> dict[str, Sight]:
    width, height = record.get("screen", SCREEN)
    return {name: Sight(*values, size=(width, height)) for name, values in record["views"].items()}


def main(file: str) -> int:
    record = json.loads(Path(file).read_text())
    sights = sights_in(record)
    corners = [Known(sight=sights[corner["view"]], pixel=tuple(corner["pixel"]), at=tuple(corner["at"])) for corner in record["known"]]
    eye, misses = stand(corners, pin=tuple(record["pin"]))
    print("camera", [round(value, 1) for value in eye], "moved", round(math.dist((eye[0], eye[2]), record["pin"]), 1), "m from the pin")
    for corner, miss in zip(record["known"], misses, strict=True):
        print(f"  {miss:6.1f} px  {corner['at']}{'  WRONG CORNER?' if miss > WRONG_MISS else ''}")
    for side in loose_sides(corners):
        print(f"  SCALE NOT FIXED: the known corners hardly differ in {side}; add one far from the others, for example where the wall meets the ground")
    for wall in record.get("walls", []):
        print(wall["name"], "(metres from its left end, height)")
        for pixel in wall["pixels"]:
            reading = on_wall(eye, sights[wall["view"]], (tuple(wall["left"]), tuple(wall["right"])), tuple(pixel))
            print(f"  {pixel}: " + ("not on this wall" if reading is None else f"{reading[0]:.1f} along, {reading[1]:.1f} high"))
    for ground in record.get("ground", []):
        print(ground["name"], f"(x, z on the ground at {ground['level']} m)")
        for pixel in ground["pixels"]:
            spot = on_ground(eye, sights[ground["view"]], ground["level"], tuple(pixel))
            print(f"  {pixel}: " + ("above the horizon" if spot is None else f"{spot[0]:.1f}, {spot[1]:.1f}"))
    return 1 if max(misses) > WRONG_MISS else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("用法：pnpm photo:camera <json>，写法见 docs/BUILDING.md")
    sys.exit(main(sys.argv[1]))
