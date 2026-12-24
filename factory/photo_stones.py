import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates

from photo_facade import COLUMN, COLUMNS, facade_sheets
from photo_pose import solve_pose

COURSE = 0.433
FULL_FRAME_DIAGONAL = 43.27
SENSOR_PIXELS = (3024, 4032)
FOCAL_35MM = 77
PIXELS_PER_METER = 200
WALL_LEFT, WINDOW_RIGHT, CORNER = 950, 1877, 2300
GROOVE_COUNT = 10
GUESS_AT_WINDOW = (2721.0, 71.4)
GUESS_AT_CORNER = (2667.0, 74.8)
PIERS = ((1395, 1592), (1890, 2296))
SUNLIT = {**{row: PIERS for row in range(1, 5)}, **{row: ((WALL_LEFT + 5, 2296),) for row in (5, 6, 7)}, **{row: ((WALL_LEFT + 5, 1130), *PIERS) for row in (8, 9)}}
INSET_TOP, INSET_BOTTOM, INSET_END = 11, 8, 5
JOINT_REACH = 9
JOINT_CONTRAST = 7.0
SHORTEST = 0.36
TONE_KEPT = 0.72
ATLAS_WIDTH = 2048
PADDING = 12
SHEET_TOP = 1024
GRANITE = {"columns": (1396, 1588), "courses": (11.25, 12.0), "scale": 200}
SPOTS = {"beltFront": (0, 0), "beltSide": (1100, 0), "plinthFront": (0, 90), "plinthSide": (460, 90), "granite": (1100, 90), "pierFront": (0, 190), "pierSide": (430, 190), "column": (1000, 190), "columnSide": (1300, 190), "baseFront": (0, 1330), "atticSide": (1140, 1330), "parapetSide": (1140, 1710), "atticFront": (0, 2080), "parapetFront": (0, 2450)}
ATLAS_HEIGHT = 3712


def groove_lines(gray: np.ndarray) -> np.ndarray:
    columns = np.r_[PIERS[0][0] : PIERS[0][1] : 6, PIERS[1][0] : PIERS[1][1] : 6]
    lines = []
    for groove in range(GROOVE_COUNT):
        left, right = GUESS_AT_WINDOW[0] + GUESS_AT_WINDOW[1] * groove, GUESS_AT_CORNER[0] + GUESS_AT_CORNER[1] * groove
        found = []
        for column in columns:
            middle = int(left + (right - left) * (column - WINDOW_RIGHT) / (2306 - WINDOW_RIGHT)) - 16
            found.append(middle + gaussian_filter1d(gray[middle : middle + 33, column - 2 : column + 3].mean(1), 1.2).argmin())
        lines.append(np.polyfit(columns, found, 1))
    fit = np.polyfit(np.arange(GROOVE_COUNT), np.array(lines), 1)
    return fit


def wall_ruler(photo: np.ndarray, fit: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    focal = FOCAL_35MM / FULL_FRAME_DIAGONAL * np.hypot(*SENSOR_PIXELS)
    columns = np.arange(WALL_LEFT, CORNER, 0.25)
    spacing = fit[0, 0] * columns + fit[0, 1]
    across, depth = (columns - photo.shape[1] / 2) * COURSE / spacing, focal * COURSE / spacing
    return columns, np.hypot(across - across[0], depth - depth[0])


def straighten(photo: np.ndarray, ends: tuple[float, float], courses: tuple[float, float], scale: float) -> np.ndarray:
    fit = groove_lines(photo.mean(2))
    columns, along = wall_ruler(photo, fit)
    start, stop = np.interp(ends, columns, along)
    source_x = np.interp(start + np.arange(int((stop - start) * scale)) / scale, along, columns)
    course = courses[0] + np.arange(int((courses[1] - courses[0]) * COURSE * scale)) / (COURSE * scale)
    source_y = (fit[0, 0] * course[:, None] + fit[1, 0]) * source_x + fit[0, 1] * course[:, None] + fit[1, 1]
    source_x = np.broadcast_to(source_x, source_y.shape)
    return np.dstack([map_coordinates(photo[..., channel], [source_y, source_x], order=3) for channel in range(3)]).clip(0, 255)


def place_sheets(atlas: np.ndarray, sheets: dict[str, tuple[np.ndarray, tuple[int, int]]]) -> dict[str, list[float]]:
    boxes = {}
    for name, (sheet, (x, y)) in sheets.items():
        padded = np.pad(sheet, ((PADDING, PADDING), (PADDING, PADDING), (0, 0)), mode="edge")
        top = SHEET_TOP + y
        atlas[top : top + padded.shape[0], x : x + padded.shape[1]] = padded
        box = (x + PADDING, top + PADDING, x + PADDING + sheet.shape[1], top + PADDING + sheet.shape[0])
        boxes[name] = [round(value / side, 6) for value, side in zip(box, (atlas.shape[1], atlas.shape[0]) * 2)]
    return boxes


def joints(strip: np.ndarray) -> list[int]:
    profile = np.median(strip, axis=0)
    sums = np.cumsum(np.vstack([np.zeros(3), profile]), axis=0)
    centers = np.arange(JOINT_REACH + 2, len(profile) - JOINT_REACH - 2)
    left = (sums[centers - 1] - sums[centers - 1 - JOINT_REACH]) / JOINT_REACH
    right = (sums[centers + 2 + JOINT_REACH] - sums[centers + 2]) / JOINT_REACH
    line = np.abs(profile[centers] - (left + right) / 2).mean(1)
    strength = np.abs(left - right).mean(1) + line
    cuts: list[int] = []
    for index in np.argsort(-strength):
        at = int(centers[index])
        gap = SHORTEST * PIXELS_PER_METER
        if strength[index] < JOINT_CONTRAST:
            break
        if gap < at < len(profile) - gap and all(abs(at - cut) > gap for cut in cuts):
            cuts.append(at)
    return sorted(cuts)


def cut_stones(photo: np.ndarray) -> list[np.ndarray]:
    height = COURSE * PIXELS_PER_METER
    flat = {span: straighten(photo, span, (-1, GROOVE_COUNT), PIXELS_PER_METER) for span in {span for spans in SUNLIT.values() for span in spans}}
    stones = []
    for row, spans in SUNLIT.items():
        top, bottom = int(row * height) + INSET_TOP, int((row + 1) * height) - INSET_BOTTOM
        for start, end in spans:
            strip = flat[(start, end)][top:bottom]
            edges = [0, *joints(strip), strip.shape[1]]
            stones += [strip[:, a + INSET_END : b - INSET_END] for a, b in zip(edges, edges[1:])]
    return stones


def calm(stones: list[np.ndarray]) -> list[np.ndarray]:
    overall = np.concatenate([stone.reshape(-1, 3) for stone in stones]).mean(0)
    return [np.clip(stone * (1 + (overall / stone.mean((0, 1)) - 1) * (1 - TONE_KEPT)), 0, 255) for stone in stones]


def pack(stones: list[np.ndarray]) -> tuple[np.ndarray, list[dict]]:
    order = sorted(range(len(stones)), key=lambda index: -stones[index].shape[1])
    cell = max(stone.shape[0] for stone in stones) + 2 * PADDING
    rows: list[list[int]] = []
    free: list[int] = []
    for index in order:
        need = stones[index].shape[1] + 2 * PADDING
        row = next((at for at, space in enumerate(free) if space >= need), None)
        if row is None:
            rows.append([])
            free.append(ATLAS_WIDTH)
            row = len(rows) - 1
        rows[row].append(index)
        free[row] -= need
    if len(rows) * cell > SHEET_TOP:
        raise ValueError("stones reach into the space kept for sheets")
    height = ATLAS_HEIGHT
    atlas = np.ones((height, ATLAS_WIDTH, 3)) * np.concatenate([stone.reshape(-1, 3) for stone in stones]).mean(0)
    cells = []
    for number, row in enumerate(rows):
        x = 0
        for index in row:
            stone = stones[index]
            padded = np.pad(stone, ((PADDING, PADDING), (PADDING, PADDING), (0, 0)), mode="edge")
            atlas[number * cell : number * cell + padded.shape[0], x : x + padded.shape[1]] = padded
            box = [(x + PADDING) / ATLAS_WIDTH, (number * cell + PADDING) / height, (x + PADDING + stone.shape[1]) / ATLAS_WIDTH, (number * cell + PADDING + stone.shape[0]) / height]
            cells.append({"box": [round(value, 6) for value in box], "length": round(stone.shape[1] / PIXELS_PER_METER, 3)})
            x += padded.shape[1]
    return atlas, cells


def main(photo_path: str, reference_path: str, atlas_path: str, cells_path: str) -> None:
    photo = np.asarray(Image.open(photo_path).convert("RGB")).astype(float)
    stones = calm(cut_stones(photo))
    atlas, cells = pack(stones)
    overall = np.concatenate([stone.reshape(-1, 3) for stone in stones]).mean(0)
    pose, _ = solve_pose(json.loads(Path(reference_path).read_text()))
    granite = straighten(photo, GRANITE["columns"], GRANITE["courses"], GRANITE["scale"])
    sheets = {**facade_sheets(photo, pose, overall), "granite": granite}
    boxes = place_sheets(atlas, {name: (sheet, SPOTS[name]) for name, sheet in sheets.items()})
    Image.fromarray(atlas.astype(np.uint8)).save(atlas_path, quality=92)
    pixels = np.concatenate([stone.reshape(-1, 3) for stone in stones]) / 255
    mean = np.where(pixels > 0.04045, ((pixels + 0.055) / 1.055) ** 2.4, pixels / 12.92).mean(0).round(4)
    toward = {name: round(math.atan2(pose.eye[0] - x, pose.eye[2] - z), 4) for name, (x, z) in COLUMNS.items()}
    column = {"toward": toward, "half": round(COLUMN["half"], 4), "height": COLUMN["height"]}
    Path(cells_path).write_text(json.dumps({"meanLinear": mean.tolist(), "column": column, "sheets": boxes, "stones": cells}, indent=1) + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:5])
