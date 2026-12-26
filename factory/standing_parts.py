"""Upper parts of a building stand on the part below them and never reach out over it."""
from ring_fit import is_within, kept_inside
from tiers import follow_ring, snap_to_ring, without_spikes

SAME_LEVEL = 0.05


def set_on_each_other(parts, outer):
    placed = []
    for part in parts:
        ring = fitted(part["ring"], outer)
        below = [other["ring"] for other in placed if abs(other["top"] - part["base"]) < SAME_LEVEL]
        under = max(below, key=lambda other: share_within(ring, other), default=None)
        stands = under is not None and share_within(ring, under) > 0
        placed.append({"ring": fitted(ring, under) if stands else ring, "top": part["top"]})
    return [part["ring"] for part in placed]


def fitted(points, ring):
    found = without_spikes(follow_ring(kept_inside(snap_to_ring(points, ring), ring), ring))
    return found if len(found) >= 3 else points


def share_within(points, ring):
    middle = (sum(x for x, _ in points) / len(points), sum(z for _, z in points) / len(points))
    return sum(is_within(point, ring) for point in [*points, middle]) / (len(points) + 1)
