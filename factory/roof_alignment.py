from collections import defaultdict

import numpy as np

from footprints import FARTHEST_SHIFT, MARGIN, drawn, fit_of_mask

FARTHEST_MOVE = 3
LEAST_GAIN = 0.1
LEAST_COVERED = 0.75
MOST_NEW_OVERLAP = 0.01
LEAST_CELLS = 40


def shifts_of(elements, frame, scan, *, fixed):
    roof, origin = scan
    halls = {element["id"]: element for element in elements if element["type"] == "way" and "building" in element.get("tags", {}) and element.get("geometry")}
    taken = np.zeros(roof.shape, "i4")
    outlines = {identity: np.array([frame.local(p["lon"], p["lat"]) for p in hall["geometry"]]) - origin for identity, hall in halls.items()}
    groups = joined(halls)
    for number, group in enumerate(groups, 1):
        for identity in group:
            place = window_of([outlines[identity]], roof.shape)
            if place:
                taken[place][drawn(outlines[identity] - corner(place), taken[place].shape)] = number
    found = {}
    for number, group in enumerate(groups, 1):
        shift = None if fixed & group else shift_of_group([outlines[identity] for identity in group], number, taken, roof)
        found.update({identity: shift for identity in group if shift})
    return found


def joined(halls):
    owner = {}
    leader = {identity: identity for identity in halls}

    def lead(identity):
        while leader[identity] != identity:
            identity = leader[identity]
        return identity

    for identity, hall in halls.items():
        for node in hall["nodes"]:
            leader[lead(identity)] = lead(owner.setdefault(node, identity))
    groups = defaultdict(set)
    for identity in halls:
        groups[lead(identity)].add(identity)
    return list(groups.values())


def window_of(rings, shape):
    pad = FARTHEST_SHIFT + MARGIN + 1
    corners = np.concatenate(rings)
    (left, top), (right, bottom) = np.floor(corners.min(0)).astype(int) - pad, np.ceil(corners.max(0)).astype(int) + pad
    return None if left < 0 or top < 0 or right > shape[1] or bottom > shape[0] else (slice(top, bottom), slice(left, right))


def corner(window):
    return window[1].start, window[0].start


def shift_of_group(rings, number, taken, roof):
    window = window_of(rings, roof.shape)
    if window is None:
        return None
    near = taken[window]
    inside, others = near == number, (near > 0) & (near != number)
    if inside.sum() < LEAST_CELLS:
        return None
    fit = fit_of_mask(inside, roof[window], others)
    dx, dz = fit["shift"]
    moved = np.roll(inside, (dz, dx), (0, 1))
    is_clear = (moved & others).sum() <= MOST_NEW_OVERLAP * inside.sum()
    is_better = fit["gain"] >= LEAST_GAIN and fit["covered after"] >= LEAST_COVERED
    return (dx, dz) if (dx or dz) and max(abs(dx), abs(dz)) <= FARTHEST_MOVE and is_better and is_clear else None


def moved_elements(elements, shifts, frame):
    shift_of_node = {node: shifts[element["id"]] for element in elements if element["type"] == "way" and element["id"] in shifts for node in element["nodes"]}

    def placed(point, node):
        if point is None or node not in shift_of_node:
            return point
        x, z = frame.local(point["lon"], point["lat"])
        longitude, latitude = frame.geographic(x + shift_of_node[node][0], z + shift_of_node[node][1])
        return {**point, "lon": longitude, "lat": latitude}

    def follow(element):
        if element["type"] == "node":
            return placed(element, element["id"])
        if element["type"] == "way" and element.get("geometry"):
            return {**element, "geometry": [placed(point, node) for point, node in zip(element["geometry"], element["nodes"])]}
        return element

    return [follow(element) for element in elements]
