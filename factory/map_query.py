import json
from datetime import datetime, timedelta

OSM_KEYS = ("building", "highway", "railway", "waterway", "natural", "landuse", "leisure", "amenity", "barrier", "water")
SPOTS = "spots"
KINDS = (*OSM_KEYS, SPOTS)
STILL_CURRENT = timedelta(days=7)
TYPE_ORDER = ("node", "way", "relation")


def map_query(bounds, date=None, kinds=KINDS):
    box = f"({bounds['south']},{bounds['west']},{bounds['north']},{bounds['east']})"
    parts = "".join(f'node["natural"="tree"]{box};node["entrance"]{box};' if kind == SPOTS else f'way["{kind}"]{box};relation["{kind}"]{box};' for kind in kinds)
    snapshot = f'[date:"{date}"]' if date else ""
    return f"[out:json][timeout:170]{snapshot};({parts});out geom;"


def snapshot_needed(date, now):
    return date if date and now - datetime.fromisoformat(date) > STILL_CURRENT else None


def map_queries(bounds, date=None):
    return {kind: map_query(bounds, date, (kind,)) for kind in KINDS}


def is_whole(content):
    try:
        found = json.loads(content)
    except ValueError:
        return False
    return "elements" in found and "remark" not in found


def merged(answers):
    elements = {(element["type"], element["id"]): element for answer in answers for element in answer["elements"]}
    return {**answers[0], "elements": sorted(elements.values(), key=lambda element: (TYPE_ORDER.index(element["type"]), element["id"]))}
