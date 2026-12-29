import math

from ring_fit import is_within

CELLS_PER_METER = 10
ROW = 1_000_000


def with_added_buildings(features, school):
    return features + [checked(entry, features) for entry in school.get("addedBuildings", [])]


def tags_of_added(school):
    return {identity_of(entry["ring"]): tags_of(entry) for entry in school.get("addedBuildings", [])}


def checked(entry, features):
    ring = [tuple(corner) for corner in entry["ring"]]
    place = f'the {entry["kind"]} at {ring[0][0]},{ring[0][1]}'
    if not entry.get("evidence", "").strip():
        raise ValueError(f"addedBuildings: {place} has no evidence")
    middle = middle_of(ring)
    under = next((identity for identity, tags, outline in features if "building" in tags and len(outline) > 3 and is_within(middle, outline[:-1], slack=0)), None)
    if under is not None:
        raise ValueError(f"addedBuildings: {place} stands on {under} of the public map, take the entry out")
    return identity_of(entry["ring"]), tags_of(entry), ring + ring[:1]


def tags_of(entry):
    return {"building": entry["kind"], **({"name": entry["name"]} if "name" in entry else {})}


def middle_of(ring):
    return tuple(math.fsum(values) / len(ring) for values in zip(*ring))


def identity_of(ring):
    x, z = (round(value * CELLS_PER_METER) + ROW // 2 for value in middle_of(ring))
    return -(x * ROW + z)
