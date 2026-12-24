import json
import sys
from dataclasses import asdict
from pathlib import Path

import numpy as np

from building_scan import ROOT, Window
from compare_scan import differences, explained, is_river_level, solid_tops

TALLEST_COUNTED = 5
THIN_WEIGHT = 0.2
ROOF_WEIGHT = 0.3
ROOF_ABOVE = 6
FAR_WEIGHT = 0.5
NEAR_PATH = 25
SAME_FAULT = 3
WALKED = {"footway", "path", "pedestrian", "steps", "cycleway"}


def weight_of(difference, ground, path_distance):
    is_roof = min(difference.scanned, difference.modelled) > ground + ROOF_ABOVE
    return (THIN_WEIGHT if difference.is_thin else 1) * (ROOF_WEIGHT if is_roof else 1) * (FAR_WEIGHT if path_distance > NEAR_PATH else 1)


def points_of(difference, ground, path_distance):
    height = min(abs(difference.scanned - difference.modelled), TALLEST_COUNTED)
    return round(difference.area * height * weight_of(difference, ground, path_distance))


def path_points(lines):
    return np.array([point for line in lines if line["kind"] in WALKED for point in along(line["points"])])


def along(points):
    for (x0, z0), (x1, z1) in zip(points, points[1:]):
        steps = max(1, int(np.hypot(x1 - x0, z1 - z0) // 5))
        yield from ((x0 + (x1 - x0) * i / steps, z0 + (z1 - z0) * i / steps) for i in range(steps + 1))


def is_repeated(difference, taken):
    return any(other.kind == difference.kind and np.hypot(other.x - difference.x, other.z - difference.z) < SAME_FAULT for other in taken)


def main(school_id, model_path):
    import survey

    raw = ROOT / "data/raw" / school_id / "lidar.npy"
    if not raw.exists():
        print(json.dumps({"skipped": True}))
        return
    place = ROOT / "schools" / school_id
    school, scope = (json.loads((place / name).read_text()) for name in ("school.json", "scope.json"))
    campus = json.loads((ROOT / "public/schools" / school_id / "map.json").read_text())
    paths = path_points(campus["lines"])
    cloud = survey.read_cloud(survey.Site(school, scope), scope, raw, survey.source_offset(school, "lidar"))
    taken, scored = [], {}
    for row in json.loads(Path(model_path).read_text()):
        window, per_meter = Window(**row["patch"]), row["cellsPerMeter"]
        model = np.array(row["heights"], dtype="f4").reshape((window.south - window.north) * per_meter, -1)
        ground = float(np.percentile(model, 10))
        faults = []
        for difference in differences(solid_tops(cloud, window), model, per_meter, window):
            if explained(difference, school.get("scanExceptions", [])) or is_river_level(difference, campus["waterLevel"]) or is_repeated(difference, taken):
                continue
            taken.append(difference)
            distance = np.hypot(paths[:, 0] - difference.x, paths[:, 1] - difference.z).min()
            faults.append({**asdict(difference), "points": points_of(difference, ground, distance)})
        scored[row["id"]] = sorted(faults, key=lambda fault: -fault["points"])
    print(json.dumps({"places": scored}))


if __name__ == "__main__":
    main(*sys.argv[1:])
