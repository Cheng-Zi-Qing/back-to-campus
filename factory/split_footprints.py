import math

from ring_fit import is_within


def split_ways(ways, school):
    pieces = list(ways)
    for split in school.get("splitFootprints", []):
        pieces = [part for way in pieces for part in (parts_of(way, split) if way[0] == split["of"] else [way])]
    return pieces


def parts_of(way, split):
    _, tags, ring = way
    pieces = cut_ring(ring[:-1], split["between"])
    return [(part["id"], {**tags, "name": part["name"]}, piece_around(part, pieces)) for part in split["parts"]]


def piece_around(part, pieces):
    around = [piece for piece in pieces if is_within(tuple(part["inside"]), piece[:-1])]
    if len(around) != 1:
        raise ValueError(f'splitFootprints: {part["name"]} is inside {len(around)} pieces, expected 1')
    return around[0]


def cut_ring(corners, between):
    first, second = sorted(min(range(len(corners)), key=lambda index: math.dist(corners[index], spot)) for spot in between)
    keeping_start = corners[: first + 1] + corners[second:]
    beyond = corners[first : second + 1]
    return [ring + ring[:1] for ring in (keeping_start, beyond)]


def tags_of_parts(tags, school):
    known = dict(tags)
    for split in school.get("splitFootprints", []):
        known |= {part["id"]: {**known[split["of"]], "name": part["name"]} for part in split["parts"]}
    return known
