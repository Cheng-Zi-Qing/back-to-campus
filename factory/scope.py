import json
import math
import re
import sys
from pathlib import Path

from geo import LocalFrame
from osm_api import area_elements, read_api, with_shapes

GRID_STEP = 20
DATA_MARGIN_METERS = 40
CAMPUS_BUILDINGS = ("university", "dormitory", "college", "stadium")


def gap_between(a, b):
    across = max(a["west"] - b["east"], b["west"] - a["east"], 0)
    along = max(a["north"] - b["south"], b["north"] - a["south"], 0)
    return math.hypot(across, along)


def stretched(area, at_least):
    return {edge: (min if edge in ("west", "north") else max)(value, at_least.get(edge, value)) for edge, value in area.items()}


def choose_scope(sites, places, rules):
    nearest = min(sites, key=lambda s: math.hypot((s["west"] + s["east"]) / 2, (s["north"] + s["south"]) / 2))
    included, frontier = [], [nearest, *places]
    waiting = [s for s in sites if s is not nearest]
    while frontier:
        reached = frontier.pop()
        included.append(reached)
        linked = [s for s in waiting if gap_between(s, reached) <= rules["linkMeters"]]
        waiting = [s for s in waiting if s not in linked]
        frontier += linked
    margin = rules["marginMeters"]
    area = {"west": min(s["west"] for s in included) - margin, "east": max(s["east"] for s in included) + margin,
            "north": min(s["north"] for s in included) - margin, "south": max(s["south"] for s in included) + margin}
    area = stretched(area, rules.get("atLeastMeters", {}))
    rounded = {edge: (math.floor if edge in ("west", "north") else math.ceil)(value / GRID_STEP) * GRID_STEP for edge, value in area.items()}
    excluded = [{**s, "gapMeters": round(min(gap_between(s, i) for i in included))} for s in waiting]
    return {"areaMeters": rounded, "included": sorted(included, key=lambda s: s["name"]), "excluded": sorted(excluded, key=lambda s: s["gapMeters"])}


def is_campus(element, operator, remembered):
    tags = element.get("tags", {})
    is_run_by_school = element["type"] == "way" and "building" in tags and re.search(operator, tags.get("operator", "")) is not None
    return element["type"] != "node" and (tags.get("building") in CAMPUS_BUILDINGS or is_run_by_school or element["id"] in remembered[element["type"]])


def find_campus(school, frame):
    reach = school["scope"]["searchMeters"]
    (west, north), (east, south) = frame.geographic(-reach, -reach), frame.geographic(reach, reach)
    elements = area_elements({"west": west, "south": south, "east": east, "north": north})
    here = {(element["type"], element["id"]) for element in elements}
    far = [element for kind, identities in school["placeIds"].items() for identity in identities if (kind, identity) not in here
           for element in read_api(f"{kind}/{identity}/full.json")["elements"]]
    return with_shapes([*elements, *far], lambda element: is_campus(element, school["scope"]["operator"], school["placeIds"]))


def as_site(element, frame):
    bounds = element["bounds"]
    west, north = frame.local(bounds["minlon"], bounds["maxlat"])
    east, south = frame.local(bounds["maxlon"], bounds["minlat"])
    return {"id": element["id"], "name": element.get("tags", {}).get("name") or f"未命名 {element['id']}",
            "west": round(west), "east": round(east), "north": round(north), "south": round(south)}


def main(school_id):
    folder = Path(__file__).resolve().parent.parent / "schools" / school_id
    school = json.loads((folder / "school.json").read_text())
    places = json.loads((folder / "places.json").read_text())["places"]
    ids = {kind: [p["osm"]["id"] for p in places if p.get("osm", {}).get("kind") == kind] for kind in ("way", "relation")}
    frame = LocalFrame(school["center"])
    found = {e["id"]: as_site(e, frame) for e in find_campus({**school, "placeIds": ids}, frame) if "bounds" in e}
    wanted = ids["way"] + ids["relation"]
    missing = [identity for identity in wanted if identity not in found]
    if missing:
        raise RuntimeError(f"landmarks not found in the map: {missing}")
    spots = [{"name": p["name"], "west": p["spot"]["x"], "east": p["spot"]["x"], "north": p["spot"]["z"], "south": p["spot"]["z"]} for p in places if "osm" not in p]
    scope = choose_scope([s for i, s in found.items() if i not in wanted], [found[i] for i in wanted] + spots, school["scope"])
    area = scope["areaMeters"]
    west, north = frame.geographic(area["west"] - DATA_MARGIN_METERS, area["north"] - DATA_MARGIN_METERS)
    east, south = frame.geographic(area["east"] + DATA_MARGIN_METERS, area["south"] + DATA_MARGIN_METERS)
    result = {"areaMeters": area, "dataBounds": {"west": round(west, 6), "south": round(south, 6), "east": round(east, 6), "north": round(north, 6)},
              "included": [s["name"] for s in scope["included"]], "excluded": [{"name": s["name"], "gapMeters": s["gapMeters"]} for s in scope["excluded"]]}
    (folder / "scope.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print("area", area, "size", area["east"] - area["west"], "x", area["south"] - area["north"])
    print("included", len(result["included"]), "excluded", [(s["name"], s["gapMeters"]) for s in result["excluded"]])


if __name__ == "__main__":
    main(sys.argv[1])
