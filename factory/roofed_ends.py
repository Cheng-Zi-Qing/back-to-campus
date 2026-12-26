"""A roof over the landing of a footbridge hides its end from the laser: the deck goes on under it at the height it has beside it."""
import math

MOST_ROOFED = 2
FEWEST_SEEN = 3
HEAD_ROOM = 2.2
STEEPEST_WALK = 0.3
STEEPEST_STAIR = 0.75


def without_roofed_ends(deck):
    return without_roofed_start(without_roofed_start(deck)[::-1])[::-1]


def without_roofed_start(deck):
    known = [index for index, (_, height, _) in enumerate(deck) if height is not None]
    for roofed in range(min(MOST_ROOFED, len(known) - FEWEST_SEEN), 0, -1):
        last, first = known[roofed - 1], known[roofed]
        if deck[last][1] - deck[first][1] > HEAD_ROOM:
            return [[x, deck[first][1], z] if known[0] <= index <= last else [x, height, z] for index, (x, height, z) in enumerate(deck)]
    return deck


def is_even(deck, *, is_stair):
    known = [spot for spot in deck if spot[1] is not None]
    steepest = STEEPEST_STAIR if is_stair else STEEPEST_WALK
    return all(abs(a[1] - b[1]) <= steepest * math.dist((a[0], a[2]), (b[0], b[2])) for a, b in zip(known, known[1:]))
