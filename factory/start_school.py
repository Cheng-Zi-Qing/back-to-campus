import json
import re
import sys
import urllib.parse
from datetime import UTC, datetime
from pathlib import Path

from downloads import download

SURVEYS = "https://raw.githubusercontent.com/hobuinc/usgs-lidar/master/boundaries/resources.geojson"
PICTURES = "https://planetarycomputer.microsoft.com/api/stac/v1/search"
ELEVATION = "https://epqs.nationalmap.gov/v1/json"
YEAR = re.compile(r"(?<!\d)(?:19|20)\d\d(?!\d)")
SCHOOL_ID = re.compile(r"[a-z][a-z0-9-]*")
NEUTRAL_SIGNS = {"stone": "#b8b2a4", "panel": "#3c4048", "lettering": "#ffffff", "accent": "#c9ccd1"}
FIRST_PLACE = {"id": "campus-center", "name": "Campus center", "detail": "measured", "note": "", "spot": {"x": 0, "z": 0, "heading": 0, "pitch": 0.05}}
FIRST_PROGRESS = """# {name}: progress

How to work: [LOOP.md](../../docs/LOOP.md). `pnpm harness {id}` reads the unchecked items, first one first.

## Open

- [ ] Replace the placeholder water and sign colours in `school.json` with colours checked against photos

## Done
"""
RIVER = {"look": "river", "silt": "#7d7a5c", "shade": "#3f4a3c"}


def ring_covers(ring, spot):
    x, y = spot
    crossings = [x < (bx - ax) * (y - ay) / (by - ay) + ax for (ax, ay), (bx, by) in zip(ring, ring[1:]) if (ay > y) != (by > y)]
    return sum(crossings) % 2 == 1


def outer_rings(geometry):
    shapes = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    return [[point[:2] for point in shape[0]] for shape in shapes]


def newest_survey(surveys, spot):
    over = [survey["properties"]["name"] for survey in surveys if any(ring_covers(ring, spot) for ring in outer_rings(survey["geometry"]))]
    if not over:
        raise RuntimeError("no public laser survey covers this place; only schools in the United States with a USGS survey can be built")
    return max(over, key=lambda name: min(map(int, YEAR.findall(name)), default=0))


def newest_picture(pictures, spot):
    if not pictures:
        raise RuntimeError("no public aerial picture covers this place")

    def room(picture):
        west, south, east, north = picture["bbox"]
        return min(spot[0] - west, east - spot[0], spot[1] - south, north - spot[1])

    widest = max(map(room, pictures))
    return max((picture for picture in pictures if room(picture) > widest / 2), key=lambda picture: picture["properties"]["datetime"])["id"]


def starting_files(school, spot, sources):
    longitude, latitude = spot
    return {
        "school.json": {
            "id": school["id"], "name": school["name"], "center": {"latitude": latitude, "longitude": longitude},
            "baseElevationMeters": sources["baseElevationMeters"], "sourceOffsets": {"lidar": [0, 0], "aerial": [0, 0]},
            "facades": {}, "defaultFacade": "redBrick", "heightsMeters": {}, "lampArea": {"west": -150, "east": 150, "north": -150, "south": 150},
            "water": RIVER, "signColors": NEUTRAL_SIGNS, "knownTrees": [],
            "sources": {key: sources[key] for key in ("mapDate", "aerialItem", "lidarSurvey")},
            "scope": {"operator": school["operator"], "searchMeters": 1700, "linkMeters": 260, "marginMeters": 100},
        },
        "places.json": {"places": [FIRST_PLACE]},
    }


def look_up(spot):
    longitude, latitude = spot
    wanted = {"collections": "naip", "bbox": f"{longitude},{latitude},{longitude},{latitude}", "limit": 50}
    pictures = json.loads(download(f"{PICTURES}?{urllib.parse.urlencode(wanted)}"))["features"]
    height = json.loads(download(f"{ELEVATION}?{urllib.parse.urlencode({'x': longitude, 'y': latitude, 'units': 'Meters', 'wkid': 4326})}"))["value"]
    return {"lidarSurvey": newest_survey(json.loads(download(SURVEYS))["features"], spot), "aerialItem": newest_picture(pictures, spot),
            "baseElevationMeters": round(float(height)), "mapDate": datetime.now(UTC).strftime("%Y-%m-%dT00:00:00Z")}


def main(school_id, name, latitude, longitude):
    if not SCHOOL_ID.fullmatch(school_id):
        raise SystemExit("the school id is a short lower-case word, such as ui")
    folder = Path(__file__).resolve().parent.parent / "schools" / school_id
    if folder.exists():
        raise SystemExit(f"schools/{school_id} is already there")
    spot = (float(longitude), float(latitude))
    files = starting_files({"id": school_id, "name": name, "operator": name}, spot, look_up(spot))
    folder.mkdir()
    for file, content in files.items():
        (folder / file).write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n")
    (folder / "PROGRESS.md").write_text(FIRST_PROGRESS.format(id=school_id, name=name))
    print(json.dumps(files["school.json"]["sources"], indent=2))
    print(f"wrote schools/{school_id}; next: pnpm school {school_id}")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        raise SystemExit('usage: pnpm school:new <id> "<name>" <latitude> <longitude>')
    main(*sys.argv[1:])
