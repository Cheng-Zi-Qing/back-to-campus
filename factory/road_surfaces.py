import math

import numpy as np

JUDGED_KINDS = {"primary", "secondary", "tertiary", "residential", "unclassified", "service"}
KEPT_SURFACES = {"concrete", "concrete:plates", "concrete:lanes", "bricks", "brick", "paving_stones", "sett"}
SUNLIT_WARMTH = 5
FEWEST_SUNLIT = 30
STEP, ACROSS = 1.0, (-1.5, 0.0, 1.5)
LIGHT_OF = np.array([0.2126, 0.7152, 0.0722])


def lightness(color):
    share = np.asarray(color, "f8") / 255
    linear = np.where(share <= 0.04045, share / 12.92, ((share + 0.055) / 1.055) ** 2.4) @ LIGHT_OF
    return 116 * np.cbrt(linear) - 16


def seen_surface(pixels, look):
    red, green, blue = np.asarray(pixels, "i4").reshape(-1, 3).T
    is_sunlit = (red - blue >= SUNLIT_WARMTH) & (red >= green)
    if is_sunlit.sum() < FEWEST_SUNLIT:
        return None
    middle = np.median(np.stack([red, green, blue], 1)[is_sunlit], axis=0)
    return "concrete" if lightness(middle) >= look["concreteFrom"] else None


def pixels_along(points, colors, corner, per_meter):
    spots = []
    for (ax, az), (bx, bz) in zip(points, points[1:]):
        long = math.dist((ax, az), (bx, bz))
        for index in range(int(long // STEP)):
            share = (index + 0.5) * STEP / long
            spots += [(ax + (bx - ax) * share - (bz - az) / long * side, az + (bz - az) * share + (bx - ax) / long * side) for side in ACROSS]
    if not spots:
        return np.empty((0, 3), colors.dtype)
    columns, rows = (np.floor((np.array(spots) - corner) * per_meter).astype(int)).T
    height, width = colors.shape[:2]
    is_inside = (columns >= 0) & (columns < width) & (rows >= 0) & (rows < height)
    return colors[rows[is_inside], columns[is_inside]]


def with_seen_surfaces(lines, ways, colors, site):
    def judged(line, way):
        if way in site["held"] or line["surface"] in KEPT_SURFACES or line["bridge"] or line["tunnel"] or line["kind"] not in JUDGED_KINDS:
            return line
        seen = seen_surface(pixels_along(line["points"], colors, site["corner"], site["per_meter"]), site["look"])
        return line if seen is None else {**line, "surface": seen}

    return [judged(line, way) for line, way in zip(lines, ways)]
