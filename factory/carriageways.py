import math
import statistics

from ground_plan import STREET_KINDS

OPPOSITE = -0.95
LONGEST_LOOK = 25
SAMPLE = 5
MOSTLY = 0.5
LANE_WIDTH, SHOULDERS = 3.3, 1.0
USUAL_LANES = 2
STRIP_BETWEEN = 1.0
NARROWEST, NARROWEST_LANE = 4.3, 3.0


def width_of_lanes(lanes):
    return round(max(lanes or 0, USUAL_LANES) * LANE_WIDTH + SHOULDERS, 2)


def stretches(line):
    return [(a, b, math.dist(a, b)) for a, b in zip(line["points"], line["points"][1:]) if math.dist(a, b) > 0]


def cosine(first, second):
    (a, b, long), (c, d, other_long) = first, second
    return ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])) / (long * other_long)


def distance(point, stretch):
    a, b, long = stretch
    share = ((point[0] - a[0]) * (b[0] - a[0]) + (point[1] - a[1]) * (b[1] - a[1])) / long ** 2
    held = max(0.0, min(1.0, share))
    return math.dist(point, (a[0] + (b[0] - a[0]) * held, a[1] + (b[1] - a[1]) * held))


def gaps_to_other_half(line, others):
    facing = [(other["width"], stretch) for other in others for stretch in stretches(other)]
    for stretch in stretches(line):
        a, b, long = stretch
        opposite = [(width, candidate) for width, candidate in facing if cosine(stretch, candidate) < OPPOSITE]
        count = math.ceil(long / SAMPLE)
        for index in range(count):
            share = (index + 0.5) / count
            point = (a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share)
            yield min(((distance(point, candidate), width) for width, candidate in opposite), default=(math.inf, 0))


def fitted_width(line, others):
    gaps = list(gaps_to_other_half(line, others))
    near = [(gap, width) for gap, width in gaps if gap < LONGEST_LOOK]
    if len(near) <= len(gaps) * MOSTLY:
        return line["width"]
    gap = statistics.median(gap for gap, _ in near)
    if gap >= (line["width"] + statistics.median(width for _, width in near)) / 2:
        return line["width"]
    return round(max(NARROWEST, min(line["width"], width_of_lanes(line["lanes"]), gap - STRIP_BETWEEN)), 2)


def ends(line):
    return {tuple(line["points"][0]), tuple(line["points"][-1])}


def width_of_neighbours(line, fitted):
    joined = [other["width"] for other in fitted if other["name"] == line["name"] and ends(other) & ends(line)]
    return line["width"] if line["bridge"] or line["name"] is None or not joined else min(line["width"], max(joined))


def lanes_that_fit(lanes, width):
    return lanes if lanes is None or width / lanes >= NARROWEST_LANE else max(1, int(width / NARROWEST_LANE))


def resized(line, width):
    return line if width == line["width"] else {**line, "width": width, "lanes": lanes_that_fit(line["lanes"], width)}


def passed_on(original, lines, is_half):
    fitted = [after for before, after in zip(original, lines) if after is not before]
    following = [resized(line, width_of_neighbours(line, fitted)) if half and line is before else line
                 for before, line, half in zip(original, lines, is_half)]
    return lines if all(line is after for line, after in zip(lines, following)) else passed_on(original, following, is_half)


def with_room_between(lines):
    is_half = [line["oneway"] and line["kind"] in STREET_KINDS for line in lines]
    halves = [line for line, half in zip(lines, is_half) if half]
    fitted = [resized(line, fitted_width(line, [other for other in halves if other is not line])) if half else line for line, half in zip(lines, is_half)]
    return passed_on(lines, fitted, is_half)
