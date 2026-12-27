import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageOps
from scipy.interpolate import RBFInterpolator
from scipy.optimize import least_squares

from street_camera import BEHIND_PIXELS, Place, Spot, ground_spot, wall_spot

UNKNOWNS = 7
SHIFTS = 2
SHIFT_REACH = 0.25
FILM_DIAGONAL = math.hypot(36, 24)
LENS_ERROR = 0.02
LENS_DOUBT = 0.1
EYE_ABOVE_GROUND = (1.2, 2.3)
EXIF_DETAILS = 0x8769
EXIF_FILM_LENS = 0xA405
TYPICAL_MISS = 0.004
WRONG_MISS = 0.02
START_LENSES = (0.6, 0.9, 1.5)
START_AWAY = 20
RULER = 10
SMOOTHING = 1.0
USAGE = "usage: pnpm photo:stand <json>, the file is described in docs/BUILDING.md"

Round = tuple[Spot, float]


@dataclass(frozen=True)
class FreeCamera:
    eye: Place
    heading: float
    pitch: float
    roll: float
    focal: float
    size: tuple[int, int]
    shift: Spot = (0.0, 0.0)

    @property
    def center(self) -> Spot:
        return (self.size[0] / 2 + self.shift[0], self.size[1] / 2 + self.shift[1])

    @property
    def axes(self) -> np.ndarray:
        heading, pitch, roll = map(math.radians, (self.heading, self.pitch, self.roll))
        right = np.array([math.cos(heading), 0, math.sin(heading)])
        ahead = np.array([math.sin(heading) * math.cos(pitch), math.sin(pitch), -math.cos(heading) * math.cos(pitch)])
        up = np.cross(right, ahead)
        return np.array([right * math.cos(roll) + up * math.sin(roll), up * math.cos(roll) - right * math.sin(roll), ahead])

    def ray(self, pixel: Spot) -> Place:
        across, rise = (pixel[0] - self.center[0]) / self.focal, (self.center[1] - pixel[1]) / self.focal
        return tuple((np.array([across, rise, 1]) @ self.axes).tolist())


@dataclass(frozen=True)
class Point:
    pixel: tuple[float | None, float | None]
    at: Place


@dataclass(frozen=True)
class Outline:
    across: float
    center: Spot
    radius: float
    height: float
    side: str


Mark = Point | Outline


def project(camera: FreeCamera, place: Place) -> Spot:
    right, up, ahead = camera.axes @ (np.array(place) - camera.eye)
    if ahead <= 0:
        return (BEHIND_PIXELS, BEHIND_PIXELS)
    return (float(camera.center[0] + camera.focal * right / ahead), float(camera.center[1] - camera.focal * up / ahead))


def outline_pixel(camera: FreeCamera, outline: Outline) -> float:
    east, south = outline.center[0] - camera.eye[0], outline.center[1] - camera.eye[2]
    away = math.hypot(east, south)
    if away <= outline.radius:
        return BEHIND_PIXELS
    turn = math.asin(outline.radius / away) * (-1 if outline.side == "left" else 1)
    direction, reach = math.atan2(south, east) + turn, math.sqrt(away**2 - outline.radius**2)
    return project(camera, (camera.eye[0] + reach * math.cos(direction), outline.height, camera.eye[2] + reach * math.sin(direction)))[0]


def misses_of(camera: FreeCamera, mark: Mark) -> list[float]:
    if isinstance(mark, Outline):
        return [outline_pixel(camera, mark) - mark.across]
    return [seen - marked for seen, marked in zip(project(camera, mark.at), mark.pixel, strict=True) if marked is not None]


def readings_in(marks: list[Mark]) -> int:
    return sum(1 if isinstance(mark, Outline) else sum(number is not None for number in mark.pixel) for mark in marks)


def middle_of(marks: list[Mark]) -> np.ndarray:
    return np.mean([mark.at if isinstance(mark, Point) else (mark.center[0], mark.height, mark.center[1]) for mark in marks], axis=0)


def unknowns_of(focal: float | None, is_shifted: bool) -> int:
    return UNKNOWNS - (focal is not None) + SHIFTS * is_shifted


def solve(marks: list[Mark], *, size: tuple[int, int], pin: Place, focal: float | None = None, is_shifted: bool = False) -> tuple[FreeCamera, list[float]]:
    unknowns, readings = unknowns_of(focal, is_shifted), readings_in(marks)
    if readings < unknowns:
        raise ValueError(f"the marks give {readings} numbers, {unknowns} are needed: a point gives two, the edge of a round tower one")
    longest = max(size)

    def camera_of(values: Any) -> FreeCamera:
        x, y, z, heading, pitch, roll = map(float, values[:6])
        shift = (float(values[7]) * longest, float(values[8]) * longest) if is_shifted else (0.0, 0.0)
        return FreeCamera((x, y, z), heading, pitch, roll, longest * math.exp(float(values[6])), size, shift)

    def misses(values: Any) -> list[float]:
        camera = camera_of(values)
        pull = [] if focal is None else [math.log(camera.focal / focal) / LENS_ERROR * TYPICAL_MISS * longest]
        slack = [offset / SHIFT_REACH * TYPICAL_MISS for offset in camera.shift]
        return [*(miss for mark in marks for miss in misses_of(camera, mark)), *pull, *slack]

    def fit(start: list[float]) -> Any:
        return least_squares(misses, start, loss="soft_l1", f_scale=TYPICAL_MISS * longest, x_scale=[5, 2, 5, 5, 5, 2, 0.2, *[0.1] * (SHIFTS * is_shifted)], max_nfev=300)

    middle = middle_of(marks)
    starts = []
    for east, south in ((0, 0), (START_AWAY, 0), (-START_AWAY, 0), (0, START_AWAY), (0, -START_AWAY)):
        eye = np.array(pin) + (east, 0, south)
        toward = middle - eye
        heading = math.degrees(math.atan2(toward[0], -toward[2]))
        pitch = math.degrees(math.atan2(toward[1], math.hypot(toward[0], toward[2])))
        starts += [[*eye, heading, pitch, 0, math.log(lens), *[0.0] * (SHIFTS * is_shifted)] for lens in (START_LENSES if focal is None else (focal / longest,))]
    camera = camera_of(min((fit(start) for start in starts), key=lambda found: found.cost).x)
    return camera, [round(math.hypot(*misses_of(camera, mark)), 1) for mark in marks]


def suspect(marks: list[Mark], *, size: tuple[int, int], pin: Place, focal: float | None = None, is_shifted: bool = False) -> int | None:
    worst_without = {}
    for index in range(len(marks)):
        others = [*marks[:index], *marks[index + 1 :]]
        if readings_in(others) <= unknowns_of(focal, is_shifted) + 1:
            return None
        worst_without[index] = max(solve(others, size=size, pin=pin, focal=focal, is_shifted=is_shifted)[1])
    return min(worst_without, key=worst_without.get)


def on_round(camera: FreeCamera, pixel: Spot, tower: Round) -> Spot | None:
    (center_x, center_z), radius = tower
    east, up, south = camera.ray(pixel)
    from_x, from_z = camera.eye[0] - center_x, camera.eye[2] - center_z
    a, b, c = east**2 + south**2, 2 * (from_x * east + from_z * south), from_x**2 + from_z**2 - radius**2
    inside = b * b - 4 * a * c
    reach = (-b - math.sqrt(inside)) / 2 / a if inside >= 0 else -1
    if reach <= 0:
        return None
    return (math.degrees(math.atan2(from_z + reach * south, from_x + reach * east)), camera.eye[1] + reach * up)


def lay_flat(picture: np.ndarray, camera: FreeCamera, *, box: tuple[float, float, float, float], level: float, per_meter: int, anchors: list[tuple[Spot, Spot]] = ()) -> np.ndarray:
    west, north, east, south = box
    x, z = np.meshgrid(np.arange(west, east, 1 / per_meter), np.arange(north, south, 1 / per_meter))
    spots = np.stack([x.ravel(), z.ravel()], 1)
    if anchors:
        landed = [ground_spot(camera.eye, camera.ray(pixel), level) for pixel, _ in anchors]
        if None in landed:
            raise ValueError("an anchor lies above the horizon")
        spots = RBFInterpolator(np.array([true for _, true in anchors], float), np.array(landed, float), kernel="thin_plate_spline", smoothing=SMOOTHING)(spots)
    right, up, ahead = camera.axes @ (np.stack([spots[:, 0], np.full(len(spots), level), spots[:, 1]]) - np.array(camera.eye)[:, None])
    depth = np.where(ahead > 0, ahead, np.nan)
    across, down = camera.center[0] + camera.focal * right / depth, camera.center[1] - camera.focal * up / depth
    seen = (across >= 0) & (across < camera.size[0]) & (down >= 0) & (down < camera.size[1])
    flat = np.zeros((len(spots), 3), np.uint8)
    flat[seen] = picture[down[seen].astype(int), across[seen].astype(int)]
    return flat.reshape(*x.shape, 3)


def save_flat(record: dict, camera: FreeCamera, picture: np.ndarray) -> None:
    box, per_meter = tuple(record["box"]), record.get("perMeter", 20)
    anchors = [(tuple(anchor["pixel"]), tuple(anchor["at"])) for anchor in record.get("anchors", [])]
    image = Image.fromarray(lay_flat(picture, camera, box=box, level=record["level"], per_meter=per_meter, anchors=anchors))
    draw = ImageDraw.Draw(image)
    west, north, east, south = box
    for x in range(math.ceil(west / RULER) * RULER, math.ceil(east), RULER):
        draw.line([((x - west) * per_meter, 0), ((x - west) * per_meter, image.height)], fill="red")
        draw.text(((x - west) * per_meter + 3, 2), str(x), fill="red")
    for z in range(math.ceil(north / RULER) * RULER, math.ceil(south), RULER):
        draw.line([(0, (z - north) * per_meter), (image.width, (z - north) * per_meter)], fill="red")
        draw.text((2, (z - north) * per_meter + 2), str(z), fill="red")
    image.save(record["to"])
    print("laid flat:", record["to"])


def mark_of(record: dict) -> Mark:
    if "side" in record:
        return Outline(record["across"], tuple(record["center"]), record["radius"], record["height"], record["side"])
    return Point(tuple(record["pixel"]), tuple(record["at"]))


def pixels_of_film_lens(millimeters: float, size: tuple[int, int]) -> float:
    return millimeters / FILM_DIAGONAL * math.hypot(*size)


def eye_note(eye: Place, stands_on: float | None) -> str:
    if stands_on is None or EYE_ABOVE_GROUND[0] <= eye[1] - stands_on <= EYE_ABOVE_GROUND[1]:
        return ""
    return f"  THE EYE IS {eye[1] - stands_on:.1f} m above the ground: add marks near the camera and low down, nothing read on the ground is true yet"


def lens_note(camera: FreeCamera, image: Image.Image) -> str:
    film = image.getexif().get_ifd(EXIF_DETAILS).get(EXIF_FILM_LENS)
    if not film:
        return ""
    told = pixels_of_film_lens(film, image.size)
    return "" if abs(math.log(camera.focal / told)) < LENS_DOUBT else f"  the photo's own data say {told:.0f} px: check with a corner that is not among the marks"


def tell(name: str, unit: str, readings: list[tuple[Any, Spot | None]]) -> None:
    print(f"{name} ({unit})")
    for pixel, reading in readings:
        print(f"  {[round(value) for value in pixel]}: " + ("not on it" if reading is None else f"{reading[0]:.1f}, {reading[1]:.1f}"))


def main(file: str) -> int:
    record = json.loads(Path(file).read_text())
    with Image.open(record["picture"]) as opened:
        picture = np.asarray(ImageOps.exif_transpose(opened).convert("RGB"))
        size = (picture.shape[1], picture.shape[0])
        focal = pixels_of_film_lens(record["focal35"], size) if "focal35" in record else None
        marks, pin = [mark_of(mark) for mark in record["marks"]], tuple(record["pin"])
        is_shifted = record.get("straightened", False)
        camera, misses = solve(marks, size=size, pin=pin, focal=focal, is_shifted=is_shifted)
        print("camera", [round(value, 1) for value in camera.eye], f"heading {camera.heading % 360:.1f} pitch {camera.pitch:.1f} roll {camera.roll:.1f}, lens {camera.focal:.0f} px, picture {size[0]} x {size[1]}{lens_note(camera, opened)}{eye_note(camera.eye, record.get('standsOn'))}")
    is_wrong = max(misses) > WRONG_MISS * max(size)
    wrong = suspect(marks, size=size, pin=pin, focal=focal, is_shifted=is_shifted) if is_wrong else None
    for index, (mark, miss) in enumerate(zip(record["marks"], misses, strict=True)):
        print(f"  {miss:6.1f} px  {mark.get('name', mark.get('at', mark.get('side')))}{'  WRONG MARK? the others agree best without it' if index == wrong else ''}")
    for ground in record.get("ground", []):
        tell(ground["name"], f"x, z at height {ground['level']}", [(pixel, ground_spot(camera.eye, camera.ray(pixel), ground["level"])) for pixel in ground["pixels"]])
    for wall in record.get("walls", []):
        tell(wall["name"], "meters from its left end, height", [(pixel, wall_spot(camera.eye, camera.ray(pixel), (wall["left"], wall["right"]))) for pixel in wall["pixels"]])
    for tower in record.get("rounds", []):
        tell(tower["name"], "degrees, 0 east and 90 south, height", [(pixel, on_round(camera, pixel, (tower["center"], tower["radius"]))) for pixel in tower["pixels"]])
    if "flat" in record:
        save_flat(record["flat"], camera, picture)
    return 1 if is_wrong else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(USAGE)
    sys.exit(main(sys.argv[1]))
