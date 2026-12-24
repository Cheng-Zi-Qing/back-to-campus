import math

from tiers import nearest_on

SLACK = 0.05
SAME_PLACE = 1e-6
MOST_CHANGE = 0.25


def kept_inside(points, ring):
    placed = [point if is_within(point, ring) else nearest_place(point, ring)[1] for point in points]
    fitted = without_repeats([spot for start, end in zip(placed, [*placed[1:], placed[0]]) for spot in wall_between(start, end, ring)])
    before = abs(area_of(points))
    return fitted if len(fitted) >= 3 and abs(abs(area_of(fitted)) - before) < MOST_CHANGE * before else points


def wall_between(start, end, ring):
    stops = [start, *crossings(start, end, ring), end]
    spots = []
    for here, there in zip(stops, stops[1:]):
        middle = ((here[0] + there[0]) / 2, (here[1] + there[1]) / 2)
        spots += [here] if is_within(middle, ring) else [here, *along_ring(here, there, ring)]
    return spots


def crossings(start, end, ring):
    found = []
    along = (end[0] - start[0], end[1] - start[1])
    for a, b in walls_of(ring):
        wall = (b[0] - a[0], b[1] - a[1])
        turn = along[0] * wall[1] - along[1] * wall[0]
        if abs(turn) < SAME_PLACE:
            continue
        gap = (a[0] - start[0], a[1] - start[1])
        share = (gap[0] * wall[1] - gap[1] * wall[0]) / turn
        beside = (gap[0] * along[1] - gap[1] * along[0]) / turn
        if 0 < share < 1 and 0 <= beside <= 1:
            found.append(share)
    found += [share for share in (share_along(corner, start, end) for corner in ring) if share is not None]
    return [(start[0] + along[0] * share, start[1] + along[1] * share) for share in sorted(found)]


def share_along(corner, start, end):
    length = math.dist(start, end)
    onto = nearest_on(corner, start, end)
    share = math.dist(start, onto) / (length or 1)
    return share if 0 < share < 1 and math.dist(corner, onto) <= SLACK else None


def along_ring(start, end, ring):
    (first, _), (last, _) = nearest_place(start, ring), nearest_place(end, ring)
    count = len(ring)
    ahead = [ring[(first + 1 + step) % count] for step in range((last - first) % count)]
    back = [ring[(first - step) % count] for step in range((first - last) % count)]
    if first == last:
        return []
    return min(ahead, back, key=lambda way: length_of([start, *way, end]))


def nearest_place(point, ring):
    places = [(index, nearest_on(point, a, b)) for index, (a, b) in enumerate(walls_of(ring))]
    return min(places, key=lambda place: math.dist(point, place[1]))


def is_within(point, ring, *, slack=SLACK):
    x, z = point
    crossed = sum((az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax for (ax, az), (bx, bz) in walls_of(ring))
    return crossed % 2 == 1 or math.dist(point, nearest_place(point, ring)[1]) <= slack


def walls_of(ring):
    return list(zip(ring, [*ring[1:], ring[0]]))


def area_of(ring):
    return sum(ax * bz - bx * az for (ax, az), (bx, bz) in walls_of(ring)) / 2


def length_of(points):
    return sum(math.dist(a, b) for a, b in zip(points, points[1:]))


def without_repeats(points):
    return [point for index, point in enumerate(points) if math.dist(point, points[index - 1]) > SLACK]
