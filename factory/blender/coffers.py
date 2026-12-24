COFFER_HALVES = (0.2, 0.105, 0.03)
COFFER_STEP = 0.025
COFFER_PITCH = 0.64
COFFERS_PER_BAY = 5
COFFER_SHIFT = -0.16
COFFER_DEPTH = 0.385


def coffer_centers(strip, windows):
    middle = (COFFERS_PER_BAY - 1) / 2
    centers = [window + COFFER_SHIFT + (index - middle) * COFFER_PITCH for window in windows for index in range(COFFERS_PER_BAY)]
    outer = COFFER_HALVES[0]
    return [center for center in centers if strip["start"] + outer < center < strip["end"] - outer]


def coffer_quads(strip, spots):
    across = edges_between(strip["start"], strip["end"], [spot[0] for spot in spots])
    along = edges_between(strip["front"], strip["back"], [spot[1] for spot in spots])
    levels = [[level_at((a + b) / 2, (c + d) / 2, spots) for c, d in zip(along, along[1:])] for a, b in zip(across, across[1:])]
    quads = []
    for i, (a, b) in enumerate(zip(across, across[1:])):
        for j, (c, d) in enumerate(zip(along, along[1:])):
            here = levels[i][j]
            quads.append((flat(a, b, c, d, here * COFFER_STEP), (0, 0, -1)))
            if i + 1 < len(levels) and levels[i + 1][j] != here:
                quads += [(wall((b, c), (b, d), level), (1 if levels[i + 1][j] > here else -1, 0, 0)) for level in steps(here, levels[i + 1][j])]
            if j + 1 < len(levels[i]) and levels[i][j + 1] != here:
                quads += [(wall((a, d), (b, d), level), (0, 1 if levels[i][j + 1] > here else -1, 0)) for level in steps(here, levels[i][j + 1])]
    return quads


def edges_between(start, end, middles):
    inner = {round(middle + side * half, 5) for middle in middles for half in COFFER_HALVES for side in (-1, 1)}
    return sorted({start, end} | {edge for edge in inner if start < edge < end})


def level_at(x, y, spots):
    return max((sum(max(abs(x - spot[0]), abs(y - spot[1])) < half for half in COFFER_HALVES) for spot in spots), default=0)


def steps(here, there):
    return range(min(here, there), max(here, there))


def flat(a, b, c, d, height):
    return ((a, c, height), (b, c, height), (b, d, height), (a, d, height))


def wall(first, second, level):
    low, high = level * COFFER_STEP, (level + 1) * COFFER_STEP
    return ((*first, low), (*second, low), (*second, high), (*first, high))
