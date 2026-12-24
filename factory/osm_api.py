import json

from downloads import Refused, download
from map_query import OSM_KEYS, TYPE_ORDER

OSM_API = "https://api.openstreetmap.org/api/0.6"
TOO_MUCH = 400
DRAWN_POINTS = (("natural", "tree"), ("entrance", None))


def read_api(path):
    return json.loads(download(f"{OSM_API}/{path}"))


def quarters(box):
    middle_x, middle_y = (box["west"] + box["east"]) / 2, (box["south"] + box["north"]) / 2
    return [{**box, "east": middle_x, "north": middle_y}, {**box, "west": middle_x, "north": middle_y},
            {**box, "east": middle_x, "south": middle_y}, {**box, "west": middle_x, "south": middle_y}]


def raw_area(box, read):
    try:
        return read(f"map.json?bbox={box['west']},{box['south']},{box['east']},{box['north']}")["elements"]
    except Refused as refusal:
        if refusal.code != TOO_MUCH:
            raise
        return [element for part in quarters(box) for element in raw_area(part, read)]


def is_drawn(element):
    tags = element.get("tags", {})
    if element["type"] == "node":
        return any(key in tags and wanted in (None, tags[key]) for key, wanted in DRAWN_POINTS)
    return any(key in tags for key in OSM_KEYS)


def area_elements(box, read=read_api):
    found = {(element["type"], element["id"]): element for element in raw_area(box, read)}
    reaching_out = [element for element in found.values() if element["type"] == "relation" and is_drawn(element)
                    and any(member["type"] == "way" and ("way", member["ref"]) not in found for member in element["members"])]
    for relation in reaching_out:
        found = {**{(element["type"], element["id"]): element for element in read(f"relation/{relation['id']}/full.json")["elements"]}, **found}
    return list(found.values())


def bounds_of(points):
    latitudes, longitudes = [point["lat"] for point in points], [point["lon"] for point in points]
    return {"minlat": min(latitudes), "minlon": min(longitudes), "maxlat": max(latitudes), "maxlon": max(longitudes)}


def with_shapes(elements, is_wanted=is_drawn):
    points = {element["id"]: {"lat": element["lat"], "lon": element["lon"]} for element in elements if element["type"] == "node"}
    lines = {element["id"]: [points[node] for node in element["nodes"] if node in points] for element in elements if element["type"] == "way"}

    def member_shape(member):
        if member["type"] == "way" and lines.get(member["ref"]):
            return {**member, "geometry": lines[member["ref"]]}
        return {**member, **points.get(member["ref"], {})} if member["type"] == "node" else member

    def shaped(element):
        if element["type"] == "node":
            return element
        if element["type"] == "way":
            geometry = lines[element["id"]]
            return {**element, "geometry": geometry, **({"bounds": bounds_of(geometry)} if geometry else {})}
        members = [member_shape(member) for member in element["members"]]
        reached = [point for member in members for point in member.get("geometry", [])]
        return {**element, "members": members, **({"bounds": bounds_of(reached)} if reached else {})}

    return sorted((shaped(element) for element in elements if is_wanted(element)), key=lambda element: (TYPE_ORDER.index(element["type"]), element["id"]))


def drawn_elements(box, read=read_api):
    def reaches(element):
        points = [element] if element["type"] == "node" else element.get("geometry") or [point for member in element.get("members", []) for point in member.get("geometry", [])]
        return any(box["west"] <= point["lon"] <= box["east"] and box["south"] <= point["lat"] <= box["north"] for point in points)

    return [element for element in with_shapes(area_elements(box, read)) if reaches(element)]
