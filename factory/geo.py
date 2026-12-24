import math

EARTH_RADIUS = 6378137


def mercator(longitude, latitude):
    return (EARTH_RADIUS * math.radians(longitude),
            EARTH_RADIUS * math.log(math.tan(math.pi / 4 + math.radians(latitude) / 2)))


class LocalFrame:
    def __init__(self, center):
        self.scale = math.cos(math.radians(center["latitude"]))
        self.x0, self.y0 = mercator(center["longitude"], center["latitude"])

    def local(self, longitude, latitude):
        x, y = mercator(longitude, latitude)
        return (x - self.x0) * self.scale, -(y - self.y0) * self.scale

    def geographic(self, x, z):
        longitude = math.degrees((x / self.scale + self.x0) / EARTH_RADIUS)
        latitude = math.degrees(2 * math.atan(math.exp((-z / self.scale + self.y0) / EARTH_RADIUS)) - math.pi / 2)
        return longitude, latitude


def join_segments(segments):
    remaining, rings = list(segments), []
    while remaining:
        ring = remaining.pop(0)
        while math.dist(ring[0], ring[-1]) > 0.5:
            match = next(((i, s) for i, s in enumerate(remaining) if min(math.dist(ring[-1], s[0]), math.dist(ring[-1], s[-1])) < 0.5), None)
            if match is None:
                break
            index, segment = match
            remaining.pop(index)
            ring = ring + (segment if math.dist(ring[-1], segment[0]) < 0.5 else segment[::-1])[1:]
        rings.append(ring)
    return rings
