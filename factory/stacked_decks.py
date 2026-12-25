"""Where one bridge passes over another, the laser sees only the upper one: the lower one keeps the slope it has on both sides."""
import math

SEEN_THROUGH_REACH = 6
BESIDE_SHARED_END = 8
CLEARLY_HIGHER = 1.0


def plan(line):
    return [(x, z) for x, _, z in line["deck"]]


def crosses(first, second):
    (ax, az), (bx, bz) = first
    (cx, cz), (dx, dz) = second
    turn = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx)
    if abs(turn) < 1e-9:
        return False
    along = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / turn
    across = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / turn
    return 0 <= along <= 1 and 0 <= across <= 1


def legs(points):
    return list(zip(points, points[1:]))


def pass_each_other(first, second):
    shared = {first[0], first[-1]} & {second[0], second[-1]}
    return any(crosses(one, other) and not shared & set(one) & set(other) for one in legs(first) for other in legs(second))


def distance_to(point, points):
    def to_leg(start, end):
        run_x, run_z = end[0] - start[0], end[1] - start[1]
        length = run_x ** 2 + run_z ** 2
        share = 0 if length == 0 else min(1, max(0, ((point[0] - start[0]) * run_x + (point[1] - start[1]) * run_z) / length))
        return math.hypot(point[0] - start[0] - share * run_x, point[1] - start[1] - share * run_z)
    return min(to_leg(start, end) for start, end in legs(points))


def lengths_along(points):
    lengths = [0.0]
    for start, end in legs(points):
        lengths.append(lengths[-1] + math.dist(start, end))
    return lengths


def is_doubtful(index, points, lengths, other):
    ends = [length for end, length in ((points[0], 0.0), (points[-1], lengths[-1])) if end in (other[0], other[-1])]
    return distance_to(points[index], other) < SEEN_THROUGH_REACH and all(abs(lengths[index] - end) > BESIDE_SHARED_END for end in ends)


def settled(line, others):
    points = plan(line)
    over = [other for other in others if pass_each_other(points, other)]
    lengths = lengths_along(points)
    doubtful = {index for index in range(1, len(points) - 1) if any(is_doubtful(index, points, lengths, other) for other in over)}
    trusted = [index for index, (_, height, _) in enumerate(line["deck"]) if height is not None and index not in doubtful]

    def height_at(index):
        if not trusted:
            return None
        before, after = max((at for at in trusted if at < index), default=None), min((at for at in trusted if at > index), default=None)
        if before is None or after is None:
            return line["deck"][index][1]
        low, high = line["deck"][before][1], line["deck"][after][1]
        sloped = round(low + (high - low) * (lengths[index] - lengths[before]) / (lengths[after] - lengths[before]), 2)
        seen = line["deck"][index][1]
        return sloped if seen is not None and seen - sloped > CLEARLY_HIGHER else seen

    return {**line, "deck": [[x, height_at(index) if index in doubtful else height, z] for index, (x, height, z) in enumerate(line["deck"])]}


def settled_decks(lines):
    plans = [plan(line) for line in lines]
    return [settled(line, plans[:index] + plans[index + 1:]) for index, line in enumerate(lines)]
