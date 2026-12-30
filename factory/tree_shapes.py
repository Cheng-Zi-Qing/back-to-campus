import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from building_scan import ROOT

GROUND, BUILDING, BRIDGE, HIGH_NOISE = 2, 6, 17, 18
LOWEST = 1.0
FEWEST = 20
EDGES = (5, 98)
SMALLEST_SHOWN = 2.0
CROWN_CORE = 0.8
HIGHEST_BASE = 0.7
SAME_TREE = 5
FELLED_REACH = 2.5
SEEN_SIZES = ("height", "crownRadius", "crownBase")


def crown_edges(heights):
    leaves = heights[heights > LOWEST]
    return tuple(np.percentile(leaves, EDGES)) if len(leaves) >= FEWEST else None


def quick_tree(points):
    return cKDTree(points[:, [0, 2]], balanced_tree=False, compact_nodes=False)


def compare(crowns, cloud, radii):
    leaves = cloud[~np.isin(cloud[:, 3], (GROUND, BUILDING, BRIDGE, 7, HIGH_NOISE))]
    ground = cloud[cloud[:, 3] == GROUND]
    spots = np.array([(crown["x"], crown["z"]) for crown in crowns])
    beneath = quick_tree(ground).query(spots)[1]
    near = quick_tree(leaves).query_ball_point(spots, radii, workers=-1)
    found = []
    for crown, floor, points in zip(crowns, beneath, near):
        edges = crown_edges(leaves[points, 1] - ground[floor, 1])
        if edges is not None:
            found.append({**crown, "scanBottom": float(edges[0]), "scanTop": float(edges[1])})
    return found


def with_crown_bases(trees, cloud):
    standing = [{"x": tree["x"], "z": tree["z"]} for tree in trees]
    measured = {(tree["x"], tree["z"]): tree["scanBottom"] for tree in compare(standing, cloud, [tree["crownRadius"] * CROWN_CORE for tree in trees])}
    return [{**tree, "crownBase": round(min(measured[spot], tree["height"] * HIGHEST_BASE), 1)} if (spot := (tree["x"], tree["z"])) in measured else tree for tree in trees]


def as_seen(trees, known):
    seen = {}
    for entry in known:
        sizes = {name: entry[name] for name in SEEN_SIZES if name in entry}
        if not sizes:
            continue
        gap, index = min((math.hypot(tree["x"] - entry["x"], tree["z"] - entry["z"]), index) for index, tree in enumerate(trees))
        if gap >= SAME_TREE:
            raise ValueError(f"knownTrees gives sizes for a tree that is not on the map: {entry['x']}, {entry['z']}")
        seen[index] = sizes
    return [{**tree, **seen.get(index, {})} for index, tree in enumerate(trees)]


def planted_spots(mapped, school):
    spots = list(mapped)
    for entry in school.get("addedTrees", []):
        spot = (entry["x"], entry["z"])
        if any(math.dist(spot, other) < SAME_TREE / 2 for other in spots):
            raise ValueError(f"addedTrees plants a tree where one already stands: {entry['x']}, {entry['z']}")
        taker = next((gone for gone in school.get("felledTrees", []) if math.dist(spot, (gone["x"], gone["z"])) <= FELLED_REACH), None)
        if taker:
            raise ValueError(f"felledTrees at {taker['x']}, {taker['z']} also takes the tree addedTrees plants at {entry['x']}, {entry['z']}: keep them more than {FELLED_REACH} m apart")
        spots.append(spot)
    return spots


def all_known_trees(school):
    return [*school["knownTrees"], *school.get("addedTrees", [])]


def main(school_id, crowns_path):
    import survey

    raw = ROOT / "data/raw" / school_id / "lidar.npy"
    if not raw.exists():
        print("no laser scan on this computer")
        return 0
    school, scope = (json.loads((ROOT / "schools" / school_id / name).read_text()) for name in ("school.json", "scope.json"))
    trees = json.loads((ROOT / "public/schools" / school_id / "map.json").read_text())["trees"]
    crowns = json.loads(Path(crowns_path).read_text())
    nearest = cKDTree([(tree["x"], tree["z"]) for tree in trees]).query([(crown["x"], crown["z"]) for crown in crowns])[1]
    radii = np.array([trees[index]["crownRadius"] for index in nearest]) * CROWN_CORE
    cloud = survey.read_cloud(survey.Site(school, scope), scope, raw, survey.source_offset(school, "lidar"))
    found = compare(crowns, cloud, radii)
    failed = False
    for name, ours, scan in (("crown starts at", "bottom", "scanBottom"), ("top is at", "top", "scanTop")):
        off = np.array([tree[ours] - tree[scan] for tree in found])
        wrong = float((np.abs(off) > SMALLEST_SHOWN).mean())
        failed |= wrong > 0.1
        print(f"{name}: ours minus scan, middle {np.median(off):+.1f} m, off by more than {SMALLEST_SHOWN:g} m in {wrong:.0%} of {len(found)} trees")
    print("NOT PASSED" if failed else "PASSED")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
