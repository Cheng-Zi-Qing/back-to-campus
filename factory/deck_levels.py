"""Compares the height of every bridge deck the page draws with the laser scan. Usage: pnpm decks <school>"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from alignment import source_offset

REACH = 0.7
LAYER = 0.4
LAYER_SHARE = 0.55
FEWEST_POINTS = 4
SAME_LEVEL = 0.5
SEEN_AT_OUR_LEVEL = 0.2
FEWEST_PLACES = 3


def places_off(points, scan, tree=None):
    tree = tree or cKDTree(scan[:, [0, 2]])
    return [(x, z, gap) for x, y, z in points if (gap := gap_at(scan[tree.query_ball_point((x, z), REACH), 1], y)) is not None]


def gap_at(heights, ours):
    if len(heights) < FEWEST_POINTS or np.mean(np.abs(heights - ours) < SAME_LEVEL) >= SEEN_AT_OUR_LEVEL:
        return None
    sorted_heights = np.sort(heights)
    layers = np.searchsorted(sorted_heights, sorted_heights + LAYER, side="right") - np.arange(len(heights))
    first = int(np.argmax(layers))
    if layers[first] < LAYER_SHARE * len(heights):
        return None
    return float(np.median(sorted_heights[first:first + layers[first]]) - ours)


def main(school_id, decks_file):
    from survey import Site, read_cloud
    root = Path(__file__).resolve().parent.parent
    school, scope = (json.loads((root / "schools" / school_id / name).read_text()) for name in ("school.json", "scope.json"))
    site = Site(school, scope)
    scan = read_cloud(site, scope, root / "data/raw" / school_id / "lidar.npy", source_offset(school, "lidar"))
    tree = cKDTree(scan[:, [0, 2]])
    decks = json.loads(Path(decks_file).read_text())
    judged = [(deck, places_off(deck["points"], scan, tree)) for deck in decks]
    faults = [(deck, off) for deck, off in judged if len(off) >= FEWEST_PLACES and len(off) > len(deck["points"]) / 2]
    print(f"{len(faults)} of {len(decks)} bridges lie at another height than in the laser scan")
    for deck, off in sorted(faults, key=lambda fault: -len(fault[1])):
        x, z, _ = off[len(off) // 2]
        print(f"  FAULT {deck['kind']} {deck['width']:.1f} m wide at {x:.0f},{z:.0f}: the scan is {np.median([gap for _, _, gap in off]):+.1f} m from ours at {len(off)} of {len(deck['points'])} places")
    print("NOT PASSED" if faults else "PASSED")
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
