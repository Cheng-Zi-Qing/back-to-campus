import json
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np
from tiers import nearest_on

ROOT = Path(__file__).resolve().parent.parent
SIDES = {"East side": (1, 0), "South side": (0, 1), "West side": (-1, 0), "North side": (0, -1)}
OUTSIDE = 1.5
STOREY = 3.6
EMPTY_ROWS = 3
STREET_DISTANCE = 14
VIEWS_PER_SIDE = (0.2, 0.5, 0.8)
COMPASS_TOWARDS = {"East side": 270, "South side": 0, "West side": 90, "North side": 180}
METERS_PER_DEGREE = 111_195
WALKED = {"footway", "path", "steps", "pedestrian"}
AT_WALL = 1.5
Ring = list[list[float]]


def wall_of(ring: Ring, facing: tuple[int, int]) -> dict[str, float]:
    axis = 0 if facing[0] else 1
    values = [point[axis] for point in ring]
    along = [point[1 - axis] for point in ring]
    edge = max(values) if sum(facing) > 0 else min(values)
    return {"edge": edge, "from": min(along), "to": max(along), "length": max(along) - min(along)}


def ground_beside(heights: Any, area: dict[str, float], ring: Ring, facing: tuple[int, int]) -> tuple[float, float]:
    wall = wall_of(ring, facing)
    out = wall["edge"] + OUTSIDE * sum(facing)
    steps = np.linspace(wall["from"], wall["to"], 9)
    spots = [(out, step) if facing[0] else (step, out) for step in steps]
    levels = [float(heights[int(z - area["north"]), int(x - area["west"])]) / 100 for x, z in spots]
    return levels[0], levels[-1]


def street_views(center: dict[str, float], ring: Ring) -> str:
    lines = []
    for name, facing in SIDES.items():
        wall = wall_of(ring, facing)
        out = wall["edge"] + STREET_DISTANCE * sum(facing)
        links = []
        for share in VIEWS_PER_SIDE:
            step = wall["from"] + share * wall["length"]
            x, z = (out, step) if facing[0] else (step, out)
            latitude = center["latitude"] - z / METERS_PER_DEGREE
            longitude = center["longitude"] + x / (METERS_PER_DEGREE * math.cos(math.radians(center["latitude"])))
            links.append(f"<https://www.google.com/maps/@?api=1&map_action=pano&viewpoint={latitude:.6f},{longitude:.6f}&heading={COMPASS_TOWARDS[name]}&pitch=8>")
        lines.append(f"- {name}: {' '.join(links)}")
    return "\n".join(lines)


def side_section(name: str, length: float, levels: tuple[float, float], top: float) -> str:
    ends = ("north", "south") if name in ("East side", "West side") else ("west", "east")
    storeys = [max(0, round((top - level) / STOREY)) for level in levels]
    measured = f"Measured: {length:.1f} m long; ground {levels[0]:.1f} at the {ends[0]} end, {levels[1]:.1f} at the {ends[1]} end, {abs(levels[0] - levels[1]):.1f} m apart; about {storeys[0]} and {storeys[1]} storeys in sight"
    rows = "\n".join("|  |  | missing |  |" for _ in range(EMPTY_ROWS))
    return f"## {name}\n\n{measured}\n\n| Part (top to bottom) | Evidence | State | Still missing |\n|---|---|---|---|\n{rows}\n"


def checklist(building: dict[str, Any], heights: Any, area: dict[str, float], views: str = "", ways: str = "") -> str:
    ring, top = building["ring"], building["roof"]
    tiers = "\n".join(f"- {tier['base']:.1f} to {tier['top']:.1f} m" for tier in building["tiers"]) or "- one part only"
    sides = "\n".join(side_section(name, wall_of(ring, facing)["length"], ground_beside(heights, area, ring, facing), top) for name, facing in SIDES.items())
    return (
        f"# {building['name']}: photo checklist\n\nSteps: `docs/BUILDING.md`. Do not write the model before this list is filled in.\n\n"
        "Photos (at least one for each side, with year, author and license):\n- East side:\n- South side:\n- West side:\n- North side:\n\n"
        f"Google Street View (open each link and look; for comparing and measuring only, do not download it or put it in the game):\n{views}\n\n"
        f"Address: {building['address'] or 'unknown'}; built: {building['year'] or 'unknown'}; roof at {top:.1f} m\n\n"
        f"Parts measured by the laser scan (it cannot show overhangs or openings):\n- lowest part up to {building['eaves']:.1f} m\n{tiers}\n\nWays into the building on the public map (each needs a row in the lists below):\n{ways}\n\n{sides}"
    )


def distance_to_ring(ring: Ring, x: float, z: float) -> float:
    return min(math.dist((x, z), nearest_on((x, z), start, end)) for start, end in zip(ring, ring[1:] + ring[:1], strict=True))


def ways_in(summary: dict[str, Any], ring: Ring) -> str:
    ends = [(line["kind"], *point) for line in summary["lines"] for point in (line["points"][0], line["points"][-1])]
    found = [
        *(("driveway ends at the wall: needs a garage door or a real opening", x, z) for kind, x, z in ends if kind == "service"),
        *(("walkway ends at the wall: needs a door", x, z) for kind, x, z in ends if kind in WALKED),
        *(("entrance on the map", entrance["x"], entrance["z"]) for entrance in summary["entrances"]),
    ]
    rows = dict.fromkeys(f"- {what} ({x:.1f}, {z:.1f})" for what, x, z in found if distance_to_ring(ring, x, z) < AT_WALL)
    return "\n".join(rows) or "- none on the map, look for them in the photos"


def remembered_note(file: Path, place_id: str) -> str:
    memories = json.loads(file.read_text())["places"] if file.exists() else []
    return next((item["note"] for item in memories if item["id"] == place_id and item.get("note")), "none yet")


def main(school_id: str, place_id: str) -> None:
    school, package = ROOT / "schools" / school_id, ROOT / "public/schools" / school_id
    target = school / "references" / f"{place_id}.md"
    if target.exists():
        raise SystemExit(f"the checklist exists and is not overwritten: {target}")
    places = json.loads((school / "places.json").read_text())["places"]
    place = next((item for item in places if item["id"] == place_id and "osm" in item), None)
    if place is None:
        raise SystemExit(f"{school_id} has no such building among its places: {place_id}; add it to places.json first")
    summary = json.loads((package / "map.json").read_text())
    building = next(item for item in summary["buildings"] if item["id"] == place["osm"]["id"])
    area = summary["areaMeters"]
    heights = np.fromfile(package / "terrain.i16", "<i2").reshape(-1, round(area["east"] - area["west"]))
    center = json.loads((school / "school.json").read_text())["center"]
    target.parent.mkdir(exist_ok=True)
    target.write_text(checklist(building, heights, area, street_views(center, building["ring"]), ways_in(summary, building["ring"])))
    remembered = remembered_note(ROOT / "private/schools" / school_id / "memories.json", place_id)
    sys.stdout.write(f"checklist: {target}\npersonal memories (this computer only, never copy them into the checklist): {remembered}. Also ask: which door was used, what is inside, what the windows look out on\n")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("usage: pnpm building <school> <place>")
    main(sys.argv[1], sys.argv[2])
