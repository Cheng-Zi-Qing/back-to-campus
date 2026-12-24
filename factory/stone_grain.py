import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SIZE = 1024
GRAIN_COUNT = 62000
GRAIN_RADIUS = (1.3, 4.6)
SHELL_COUNT = 420
PIT_COUNT = 900
SLOPE = 0.55
SEED = 1847


def lay_grains(random: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    height = np.zeros((SIZE, SIZE))
    tone = np.zeros((SIZE, SIZE))
    radii = np.clip(random.lognormal(0.72, 0.36, GRAIN_COUNT), *GRAIN_RADIUS)
    for radius, x, y, lift, shade in zip(radii, random.uniform(0, SIZE, GRAIN_COUNT), random.uniform(0, SIZE, GRAIN_COUNT), random.uniform(0, 1.6, GRAIN_COUNT), random.normal(0, 1, GRAIN_COUNT)):
        press(height, tone, (x, y, radius, radius, 0.0), lift, shade)
    for _ in range(SHELL_COUNT):
        x, y, angle = random.uniform(0, SIZE), random.uniform(0, SIZE), random.uniform(0, np.pi)
        press(height, tone, (x, y, random.uniform(5, 13), random.uniform(1.6, 3.2), angle), random.uniform(1.4, 2.4), random.uniform(0.6, 2.2))
    return height, tone


def press(height: np.ndarray, tone: np.ndarray, ellipse: tuple[float, float, float, float, float], lift: float, shade: float) -> None:
    x, y, long, short, angle = ellipse
    reach = int(np.ceil(long)) + 1
    columns, rows = np.arange(int(x) - reach, int(x) + reach + 1), np.arange(int(y) - reach, int(y) + reach + 1)
    dx, dy = np.meshgrid(columns - x, rows - y)
    along, across = dx * np.cos(angle) + dy * np.sin(angle), dy * np.cos(angle) - dx * np.sin(angle)
    dome = 1 - (along / long) ** 2 - (across / short) ** 2
    spot = np.ix_(rows % SIZE, columns % SIZE)
    level = lift + short * np.sqrt(np.clip(dome, 0, None))
    wins = (dome > 0) & (level > height[spot])
    height[spot] = np.where(wins, level, height[spot])
    tone[spot] = np.where(wins, shade, tone[spot])


def carve_pits(height: np.ndarray, random: np.random.Generator) -> np.ndarray:
    seeds = np.zeros_like(height)
    seeds[random.integers(0, SIZE, PIT_COUNT), random.integers(0, SIZE, PIT_COUNT)] = random.uniform(0.4, 1.6, PIT_COUNT)
    pits = gaussian_filter(seeds, 2.6, mode="wrap") * 2 * np.pi * 2.6**2
    return height - pits * 3.2


def main(output: str) -> None:
    random = np.random.default_rng(SEED)
    height, tone = lay_grains(random)
    height = gaussian_filter(carve_pits(height, random), 0.7, mode="wrap")
    slope_x = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    slope_y = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    sunk = height - gaussian_filter(height, 7, mode="wrap")
    speckle = 0.55 * gaussian_filter(tone, 0.6, mode="wrap") + 0.75 * sunk / sunk.std()
    packed = np.dstack([-slope_x * SLOPE, slope_y * SLOPE, speckle / 3.2])
    Image.fromarray((np.clip(packed, -1, 1) * 127.5 + 127.5).astype(np.uint8)).save(output)


if __name__ == "__main__":
    main(sys.argv[1])
