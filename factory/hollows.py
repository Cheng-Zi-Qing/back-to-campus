"""Pits and humps in paved ground: a spot that everything around it stands above, or below, by more than a kerb."""
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
REACHES = (4, 8, 14)
STEP = 0.45
SMALLEST = 8
EDGE_VALUE = 128
PER_METER = 2
KNOWN_WITHIN = 15
USAGE = "usage: pnpm hollows <school>"


@dataclass(frozen=True)
class Hollow:
    kind: str
    row: int
    column: int
    size: int
    deep: float


def rim_of(reach):
    rim = np.ones((2 * reach + 1, 2 * reach + 1), bool)
    rim[1:-1, 1:-1] = False
    return rim


def closed_shapes(ground, buildings):
    pits, humps = np.zeros(ground.shape, bool), np.zeros(ground.shape, bool)
    for reach in REACHES:
        in_the_open = ~ndimage.maximum_filter(buildings, size=2 * reach + 1, mode="nearest")
        pits |= in_the_open & (ground < ndimage.minimum_filter(ground, footprint=rim_of(reach), mode="nearest") - STEP)
        humps |= in_the_open & (ground > ndimage.maximum_filter(ground, footprint=rim_of(reach), mode="nearest") + STEP)
    return pits, humps


def found_in(ground, paved, buildings):
    around = ndimage.median_filter(ground, size=2 * REACHES[-1] + 1, mode="nearest")
    found = []
    for kind, mask in zip(("pit", "hump"), closed_shapes(ground, buildings)):
        pieces, count = ndimage.label(mask & paved)
        for label, window in enumerate(ndimage.find_objects(pieces), start=1):
            inside = pieces[window] == label
            if inside.sum() < SMALLEST:
                continue
            rows, columns = np.nonzero(inside)
            off = np.abs(ground[window] - around[window])[inside]
            worst = int(np.argmax(off))
            found.append(Hollow(kind, int(rows[worst] + window[0].start), int(columns[worst] + window[1].start), int(inside.sum()), float(off[worst])))
    return sorted(found, key=lambda hollow: -hollow.deep)


def main(school_id):
    from survey import Site
    published = ROOT / "public" / "schools" / school_id
    school, scope = (json.loads((ROOT / "schools" / school_id / name).read_text()) for name in ("school.json", "scope.json"))
    summary = json.loads((published / "map.json").read_text())
    site = Site(school, scope)
    ground = np.fromfile(published / "terrain.i16", "<i2").reshape(site.depth, site.width) / 100
    hard = (np.asarray(Image.open(published / "ground.png")) >= EDGE_VALUE).any(axis=2)
    paved = hard.reshape(site.depth, PER_METER, site.width, PER_METER).all(axis=(1, 3))
    buildings = site.raster([building["ring"] for building in summary["buildings"]])
    known = [(entry["x"], entry["z"]) for entry in school.get("knownHollows", [])]
    is_known = lambda x, z: any(abs(x - at_x) + abs(z - at_z) < KNOWN_WITHIN for at_x, at_z in known)
    faults = [(hollow, hollow.column + site.west, hollow.row + site.north) for hollow in found_in(ground.astype("f4"), paved, buildings)]
    open_faults = [fault for fault in faults if not is_known(fault[1], fault[2])]
    print(f"{len(faults)} pits and humps in paved ground, {len(faults) - len(open_faults)} of them known")
    for hollow, x, z in open_faults:
        print(f"  {hollow.kind} at {x},{z}: {hollow.deep:.1f} m {'below' if hollow.kind == 'pit' else 'above'} the ground around it, {hollow.size} m2")
    if open_faults:
        raise SystemExit("NOT PASSED: look at each in Street View; a real one (a sunken court, a loading dock) goes into knownHollows in school.json with the evidence, the others are faults of the ground")
    print("PASSED")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(USAGE)
    main(sys.argv[1])
