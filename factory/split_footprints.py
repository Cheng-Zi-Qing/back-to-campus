import math

from ring_fit import is_within


def split_ways(ways, school):
    outlines = school.get("outlines", {})
    pieces = [(identity, tags, closed(outlines[str(identity)])) if str(identity) in outlines else (identity, tags, ring) for identity, tags, ring in ways]
    for split in school.get("splitFootprints", []):
        pieces = [part for way in pieces for part in (parts_of(way, split) if way[0] == split["of"] else [way])]
    return pieces


def closed(corners):
    ring = [tuple(corner) for corner in corners]
    return ring + ring[:1]


def tags_of_part(tags, part):
    return {**tags, "name": part["name"]} if "name" in part else {tag: value for tag, value in tags.items() if tag != "name"}


def parts_of(way, split):
    _, tags, ring = way
    pieces = cut_ring(ring[:-1], split["between"], [tuple(spot) for spot in split.get("along", [])])
    return [(part["id"], tags_of_part(tags, part), piece_around(part, pieces)) for part in split["parts"]]


def piece_around(part, pieces):
    around = [piece for piece in pieces if is_within(tuple(part["inside"]), piece[:-1])]
    if len(around) != 1:
        raise ValueError(f'splitFootprints: {part.get("name", part["id"])} is inside {len(around)} pieces, expected 1')
    return around[0]


def cut_ring(corners, between, along):
    start, end = (min(range(len(corners)), key=lambda index: math.dist(corners[index], spot)) for spot in between)
    first, second = sorted((start, end))
    bends = along if start == first else along[::-1]
    keeping_start = corners[: first + 1] + bends + corners[second:]
    beyond = corners[first : second + 1] + bends[::-1]
    return [ring + ring[:1] for ring in (keeping_start, beyond)]


def tags_of_parts(tags, school):
    known = dict(tags)
    for split in school.get("splitFootprints", []):
        known |= {part["id"]: tags_of_part(known[split["of"]], part) for part in split["parts"]}
    return known
