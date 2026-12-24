import json
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from scipy import ndimage

from building_scan import ROOT, Window
from compare_scan import NOTHING, cells_of, explained, model_range, solid_tops

NARROW_METERS = 3
DEEP_METERS = 1.5
SMALLEST_GAP = 4
FEWEST_RETURNS = 3
LOW_SHARE, HIGH_SHARE = 0.1, 1
CLEARLY = 2
SMALLEST_HOLLOW = 25
STEP_UP = 0.5
FARTHEST_STAND = 25
SLIMMEST_MAST = 4
SHORTEST_MAST = 8
MAST_REACH = 7
MAST_RETURNS = 8
MAST_SLACK = 5
WIDEST_OPENING = 9
SMALLEST_OPENING, LARGEST_OPENING = 4, 45
OPENING_DEEP, OPENING_SHALLOW = 1.2, 0.5
THROUGH_THE_ROOF = 6
SAME_SURFACE = 1
SIDES = {"west": (-1, 0), "east": (1, 0), "north": (0, -1), "south": (0, 1)}


def returns_at(cloud, window, share):
    points, (rows, columns), shape = cells_of(cloud, window)
    order = np.lexsort((points[:, 1], columns, rows))
    cells, heights = (rows * shape[1] + columns)[order], points[order, 1]
    known, first, count = np.unique(cells, return_index=True, return_counts=True)
    found = np.full(shape[0] * shape[1], np.nan)
    found[known] = np.where(count >= FEWEST_RETURNS, heights[first + np.minimum((count * share).astype(int), count - 1)], np.nan)
    return found.reshape(shape)


def hollows(model, lowest, highest, *, per_meter, window):
    low, high = model_range(model, per_meter)
    with np.errstate(invalid="ignore"):
        wrong = {"missing": lowest > high + CLEARLY, "extra": highest < low - CLEARLY}
    found = []
    for kind, cells in wrong.items():
        modelled, real = (high, lowest) if kind == "missing" else (low, highest)
        groups, count = ndimage.label(cells)
        for number in range(1, count + 1):
            rows, columns = np.nonzero(groups == number)
            if len(rows) < SMALLEST_HOLLOW:
                continue
            found.append({"kind": kind, "x": round(window.west + float(columns.mean())), "z": round(window.north + float(rows.mean())), "area": len(rows), "scanned": round(float(np.median(real[rows, columns])), 1), "modelled": round(float(np.median(modelled[rows, columns])), 1)})
    return sorted(found, key=lambda hollow: -hollow["area"])


def false_gaps(model, scanned, per_meter, window):
    known = np.where(model == NOTHING, np.nan, model)
    filled = np.nan_to_num(known, nan=float(np.nanmin(known)))
    closed = ndimage.grey_closing(filled, size=NARROW_METERS * per_meter + 1)
    depth = closed - filled
    real = np.kron(scanned, np.ones((per_meter, per_meter)))
    with np.errstate(invalid="ignore"):
        wrong = (depth > DEEP_METERS) & (real > filled + depth / 2)
    groups, count = ndimage.label(wrong, structure=np.ones((3, 3)))
    found = []
    for number in range(1, count + 1):
        rows, columns = np.nonzero(groups == number)
        area = len(rows) / per_meter**2
        if area < SMALLEST_GAP:
            continue
        found.append({"x": round(window.west + float(columns.mean()) / per_meter, 1), "z": round(window.north + float(rows.mean()) / per_meter, 1), "area": round(area), "depth": round(float(np.median(depth[rows, columns])), 1)})
    return sorted(found, key=lambda gap: -gap["area"] * gap["depth"])


def filled_in(heights):
    nearest = ndimage.distance_transform_edt(np.isnan(heights), return_distances=False, return_indices=True)
    return heights[tuple(nearest)]


def cell_groups(cells):
    groups, count = ndimage.label(cells, structure=np.ones((3, 3)))
    return [np.nonzero(groups == number) for number in range(1, count + 1)]


def missing_masts(cloud, model, *, per_meter, window):
    points, (rows, columns), shape = cells_of(cloud, window)
    lowest = np.full(shape, np.inf)
    np.minimum.at(lowest, (rows, columns), points[:, 1])
    foot = ndimage.minimum_filter(lowest, size=MAST_REACH)
    broad = ndimage.grey_opening(filled_in(returns_at(cloud, window, HIGH_SHARE)), size=MAST_REACH + 2)
    is_high = points[:, 1] > broad[rows, columns] + SHORTEST_MAST
    high = np.zeros(shape, dtype=int)
    np.add.at(high, (rows[is_high], columns[is_high]), 1)
    drawn = model_range(model, per_meter)[1]
    found = []
    for own_rows, own_columns in cell_groups(high > 0):
        reach = max(np.ptp(own_rows), np.ptp(own_columns)) + 1
        own = is_high & np.isin(rows * shape[1] + columns, own_rows * shape[1] + own_columns)
        if reach > MAST_REACH or own.sum() < MAST_RETURNS:
            continue
        top, base = float(np.percentile(points[own, 1], 90)), float(foot[own_rows, own_columns].min())
        x, z = float(np.median(points[own, 0])), float(np.median(points[own, 2]))
        near = drawn[max(0, own_rows.min() - 1):own_rows.max() + 2, max(0, own_columns.min() - 1):own_columns.max() + 2]
        if top - base < SLIMMEST_MAST * reach or np.nanmax(near, initial=-np.inf) > top - MAST_SLACK:
            continue
        found.append({"x": round(x, 1), "z": round(z, 1), "top": round(top, 1), "base": round(base, 1)})
    return sorted(found, key=lambda mast: (mast["x"], mast["z"]))


def missing_openings(model, lowest, *, per_meter, window):
    scan, drawn = filled_in(lowest), filled_in(model_range(model, per_meter)[0])
    level, own_level = (ndimage.grey_closing(heights, size=WIDEST_OPENING) for heights in (scan, drawn))
    is_missing = (level - scan > OPENING_DEEP) & (level - scan < THROUGH_THE_ROOF) & (np.abs(level - drawn) < SAME_SURFACE) & (own_level - drawn < OPENING_SHALLOW)
    return [
        {"x": round(window.west + float(columns.mean()) + 0.5, 1), "z": round(window.north + float(rows.mean()) + 0.5, 1), "area": len(rows), "depth": round(float(np.median((level - scan)[rows, columns])), 1)}
        for rows, columns in cell_groups(is_missing) if SMALLEST_OPENING <= len(rows) <= LARGEST_OPENING
    ]


def unexplained(places, exceptions):
    return [place for place in places if explained(SimpleNamespace(x=place["x"], z=place["z"]), exceptions) is None]


def meters_to_stand(heights, per_meter, window, field, side):
    out_x, out_z = SIDES[side]
    half = field["wide"] / 2 if out_x else field["long"] / 2
    spread = (field["long"] if out_x else field["wide"]) / 4
    x, z = field["center"]["x"] + out_x * half, field["center"]["z"] + out_z * half

    def height(away, along):
        row, column = int((z + out_z * away + abs(out_x) * along - window.north) * per_meter), int((x + out_x * away + abs(out_z) * along - window.west) * per_meter)
        return heights[row, column] if 0 <= row < heights.shape[0] and 0 <= column < heights.shape[1] else np.nan

    level = np.nanmedian([height(0, along) for along in np.linspace(-spread, spread, 9)])
    reached = [next((away for away in np.arange(0, FARTHEST_STAND, 1 / per_meter) if height(away, along) > level + STEP_UP), None) for along in np.linspace(-spread, spread, 9)]
    known = [away for away in reached if away is not None]
    return round(float(np.median(known)), 1) if known else None


def main(school_id, model_path):
    import survey

    raw = ROOT / "data/raw" / school_id / "lidar.npy"
    if not raw.exists():
        print(json.dumps({"skipped": True}))
        return
    school, scope = (json.loads((ROOT / "schools" / school_id / name).read_text()) for name in ("school.json", "scope.json"))
    cloud = survey.read_cloud(survey.Site(school, scope), scope, raw, survey.source_offset(school, "lidar"))
    answer = {}
    for row in json.loads(Path(model_path).read_text()):
        window, per_meter = Window(**row["patch"]), row["cellsPerMeter"]
        model = np.array(row["heights"], dtype="f4").reshape((window.south - window.north) * per_meter, -1)
        scanned = solid_tops(cloud, window)
        seen, drawn = row.get("seenField"), row.get("drawnField")
        margins = [{"side": side, "scanned": meters_to_stand(scanned, 1, window, seen, side), "modelled": meters_to_stand(np.where(model == NOTHING, np.nan, model), per_meter, window, drawn, side)} for side in SIDES] if seen and drawn else []
        lowest, highest = returns_at(cloud, window, LOW_SHARE), returns_at(cloud, window, HIGH_SHARE)
        known = school.get("scanExceptions", [])
        answer[row["id"]] = {"gaps": unexplained(false_gaps(model, lowest, per_meter, window), known), "hollows": unexplained(hollows(model, lowest, highest, per_meter=per_meter, window=window), known), "margins": margins,
                             **({"masts": unexplained(missing_masts(cloud, model, per_meter=per_meter, window=window), known), "openings": unexplained(missing_openings(model, lowest, per_meter=per_meter, window=window), known)} if seen else {})}
    print(json.dumps({"places": answer}))


if __name__ == "__main__":
    main(*sys.argv[1:])
