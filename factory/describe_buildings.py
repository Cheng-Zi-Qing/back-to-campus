import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

from doors import find_doors
from gates import find_gates, is_near
from ring_fit import is_within, nearest_place, walls_of
from roof_form import roof_form
from skywalks import is_skywalk, pillars_of, without_hidden_walks
from added_buildings import tags_of_added
from outline_direction import with_outlines_one_way
from split_footprints import tags_of_parts

KINDS = {
    "garage": ("garage", "garages", "shed", "cabin"),
    "house": ("house", "detached"),
    "apartment": ("apartments", "residential"),
    "shop": ("commercial", "retail"),
    "ramp": ("parking",),
    "canopy": ("roof",),
    "stand": ("stadium", "grandstand"),
    "church": ("church",),
    "campus": ("university", "dormitory", "hospital", "school", "government", "public"),
    "industrial": ("industrial",),
}
NAMES = (
    ("ramp", re.compile(r"\bRamp\b|\bParking\b(?!.*Booth)")),
    ("shelter", re.compile(r"\bShelter( \d+)?$|^Pavilion$")),
    ("church", re.compile(r"\bChurch\b|\bChapel\b")),
)
OFF_THE_WALL = 2


def is_ramp(tags):
    return tags.get("building") in KINDS["ramp"] or NAMES[0][1].search(tags.get("name", "")) is not None


SLOPED_KINDS = ("house", "apartment", "campus", "block")
STOREYED_KINDS = ("campus", "apartment")
LOWEST_STOREY, HIGHEST_STOREY, DORMITORY_STOREY = 2.6, 5.5, 3.1
DORMITORY_NAME = r"\bResidence Hall\b|\bDormitory\b"
SHOP_TAGS = ("shop", "cuisine", "brand")
SHOP_AMENITIES = ("restaurant", "bar", "cafe", "fast_food", "pub", "bank", "fuel", "pharmacy", "ice_cream", "theatre", "cinema")
STREETS = ("residential", "tertiary", "secondary", "primary", "unclassified", "pedestrian")
ALLEYS = (*STREETS, "service")
UNIVERSITY_KINDS = ("university", "dormitory")
UNSAID = "yes"
LARGE_TYPES = ("campus", "shop", "block", "ramp", "venue")
TOUCHING, LEAST_SHARED = 0.6, 3
SMALLEST_HOUSE, LARGEST_HOUSE = 48, 330
TALLEST_HOUSE = 12.5
STREET_STEP = 2.0
FAR_STREET = 90
SLOPE_REACHES = (2, 1)
FEWEST_SLOPES = 6
LEVEL_SLOPE = 0.12
LEVEL_SHARE = 0.4
LARGE_KINDS = ("campus", "shop", "block", "apartment", "industrial")
MOST_LEVELS = 2
SAME_LEVEL = 0.2
SHARE_ON_LEVELS = 0.6
FEWEST_HEIGHTS = 12
SHEER = 1.6
LEAST_ROOF_SHARE = 0.12
SAME_MIDDLE = 1.0
SAME_AREA_SHARE = 0.9


def area_of(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def type_of(building, tags, school):
    name = building["name"] or ""
    special = [kind for kind, known in school.get("types", {}).items() if name in known or building.get("id") in known]
    if special:
        return special[0]
    if is_skywalk(building, tags):
        return "skywalk"
    named = [kind for kind, pattern in NAMES if pattern.search(name)]
    if named:
        return named[0]
    if tags.get("amenity") == "shelter":
        return "shelter"
    tagged = next((kind for kind, values in KINDS.items() if building["kind"] in values), None)
    if tagged is not None:
        return tagged
    if tags.get("amenity") in SHOP_AMENITIES or any(tag in tags for tag in SHOP_TAGS):
        return "shop"
    if name:
        return "campus"
    area = area_of(building["ring"])
    if area < SMALLEST_HOUSE:
        return "garage"
    return "house" if area < LARGEST_HOUSE and building["eaves"] - building["ground"] < TALLEST_HOUSE else "block"


def types_of(buildings, tags, school):
    found = {building["id"]: type_of(building, tags.get(building["id"], {}), school) for building in buildings}
    guessed = [building for building in buildings if found[building["id"]] == "house" and building["kind"] == UNSAID and not building["name"]]
    large = [building for building in buildings if found[building["id"]] in LARGE_TYPES]
    return {**found, **{building["id"]: "block" for building in guessed if any(shares_wall(building["ring"], other["ring"]) for other in large)}}


def shares_wall(ring, other):
    if not is_near(other, ring):
        return False
    return sum(math.dist(a, b) / 2 for (a, b) in walls_of(ring) for end in (a, b) if is_within(tuple(end), other, slack=TOUCHING) and is_within(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), other, slack=TOUCHING)) > LEAST_SHARED


def address_of(tags):
    parts = [tags.get("addr:housenumber"), tags.get("addr:street")]
    return " ".join(parts) if all(parts) else None


def is_university(building, tags, school):
    name = building["name"]
    rules = school.get("university", {})
    if name is None or name in rules.get("not", []):
        return False
    operator = school["scope"]["operator"]
    return name in rules.get("also", []) or operator in name or operator in tags.get("operator", "") or building["kind"] in UNIVERSITY_KINDS


def without_borrowed_names(buildings, school):
    spots = [entry["at"] for entry in school.get("unnamed", [])]
    is_borrowed = lambda building: any(math.dist(middle_of(building["ring"]), spot) < SAME_MIDDLE for spot in spots)
    return [{**building, "name": None} if is_borrowed(building) else building for building in buildings]


def without_duplicates(buildings):
    named = [building for building in buildings if building["name"]]
    return [building for building in buildings if building["name"] or not any(is_same_footprint(building, other) for other in named)]


def is_same_footprint(building, other):
    (x, z), (other_x, other_z) = middle_of(building["ring"]), middle_of(other["ring"])
    areas = sorted((area_of(building["ring"]), area_of(other["ring"])))
    return math.hypot(x - other_x, z - other_z) < SAME_MIDDLE and areas[0] > SAME_AREA_SHARE * areas[1]


def street_points(lines, kinds):
    points = []
    for line in lines:
        if line["kind"] not in kinds:
            continue
        for (x0, z0), (x1, z1) in zip(line["points"], line["points"][1:]):
            steps = max(1, math.ceil(math.hypot(x1 - x0, z1 - z0) / STREET_STEP))
            points += [(x0 + (x1 - x0) * step / steps, z0 + (z1 - z0) * step / steps) for step in range(steps + 1)]
    return np.array(points)


def middle_of(ring):
    xs, zs = zip(*ring)
    return (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2


def nearest_street(building, lines, tree=None):
    points, index = tree or index_streets(lines, STREETS)
    distance, found = index.query(middle_of(building["ring"]))
    return None if distance > FAR_STREET else [round(float(value), 1) for value in outside_of(building["ring"], points[found])]


def outside_of(ring, point):
    ring = [tuple(corner) for corner in ring]
    if not is_within(tuple(point), ring, slack=0):
        return point
    place = nearest_place(tuple(point), ring)[1]
    depth = math.dist(place, point) or 1
    return [at + (at - came) / depth * OFF_THE_WALL for at, came in zip(place, point)]


def index_streets(lines, kinds):
    points = street_points(lines, kinds)
    return points, cKDTree(points)


def roof_color(pixels):
    red, green, blue = (pixels[:, channel].astype(float) for channel in range(3))
    is_leaf = (2 * green - red - blue) / (red + green + blue + 1) > 0.045
    bare = pixels[~is_leaf]
    if len(bare) < max(4, LEAST_ROOF_SHARE * len(pixels)):
        return None
    return "#" + "".join(f"{round(float(value)):02x}" for value in np.median(bare, axis=0))


def local_slope(heights, inside, reach):
    offsets = np.arange(-reach, reach + 1)
    size = len(offsets)
    whole = ndimage.binary_erosion(inside, np.ones((size, size)))
    across = np.tile(offsets, (size, 1)) / ((offsets**2).sum() * size)
    covered = np.where(inside, heights, 0)
    return np.hypot(*(ndimage.correlate(covered, weights, mode="constant") for weights in (across, across.T)))[whole]


def is_pitched(heights, inside):
    slopes = next((found for found in (local_slope(heights, inside, reach) for reach in SLOPE_REACHES) if len(found) >= FEWEST_SLOPES), None)
    return slopes is not None and bool(np.mean(slopes < LEVEL_SLOPE) < LEVEL_SHARE)


def has_level_roofs(kind, heights, inside):
    core = ndimage.binary_erosion(inside, np.ones((3, 3)))
    left = np.sort(heights[core])
    if kind not in LARGE_KINDS or len(left) < FEWEST_HEIGHTS:
        return False
    for _ in range(MOST_LEVELS):
        crowd = np.searchsorted(left, left + SAME_LEVEL, side="right") - np.arange(len(left))
        lowest = int(crowd.argmax()) if len(left) else 0
        left = np.concatenate([left[:lowest], left[lowest + (crowd[lowest] if len(left) else 0) :]])
    return bool(1 - len(left) / core.sum() >= SHARE_ON_LEVELS)


def has_one_roof(kind, heights, inside):
    return kind in ("house", "skywalk") or (kind == "apartment" and is_pitched(heights, inside))


def floor_height(building, kind):
    if kind not in STOREYED_KINDS:
        return None
    try:
        height = (building["roof"] - building["ground"]) / float(building["levels"])
    except (TypeError, ValueError, ZeroDivisionError):
        height = 0
    if LOWEST_STOREY < height < HIGHEST_STOREY:
        return round(height, 2)
    is_dormitory = building["kind"] == "dormitory" or re.search(DORMITORY_NAME, building["name"] or "")
    return DORMITORY_STOREY if is_dormitory else None


def roof_pitch(heights, inside):
    slopes = local_slope(heights, inside, 1)
    sloping = slopes[(slopes > LEVEL_SLOPE) & (slopes < SHEER)]
    return round(float(np.median(sloping)), 2) if len(sloping) >= FEWEST_SLOPES else None


def is_sloped(name, measured, school):
    seen = school.get("looks", {}).get(name, {}).get("roof")
    return measured if seen is None else seen != "flat"


def roof_form_of(name, measured, school):
    seen = school.get("looks", {}).get(name, {}).get("roof")
    return measured if seen is None or measured is None else {**measured, "isHipped": seen == "hip"}


def measured_form(ring, inside, frame):
    corner, heights = frame
    cells = lambda x, z: (np.clip((z - corner[1]).astype(int), 0, inside.shape[0] - 1), np.clip((x - corner[0]).astype(int), 0, inside.shape[1] - 1))
    return roof_form(ring, lambda x, z: inside[cells(x, z)], lambda x, z: heights[cells(x, z)])


def mask_of(ring, frame):
    west, north, width, depth, per_meter = frame
    image = Image.new("L", (width, depth))
    ImageDraw.Draw(image).polygon([((x - west) * per_meter[0], (z - north) * per_meter[1]) for x, z in ring], fill=1)
    return np.asarray(image).astype(bool)


def window_of(ring, area, shape):
    per_meter = (shape[1] / (area["east"] - area["west"]), shape[0] / (area["south"] - area["north"]))
    xs, zs = zip(*ring)
    left, right = (int(np.clip((x - area["west"]) * per_meter[0], 0, shape[1])) for x in (min(xs), max(xs) + 1))
    top, bottom = (int(np.clip((z - area["north"]) * per_meter[1], 0, shape[0])) for z in (min(zs), max(zs) + 1))
    frame = (area["west"] + left / per_meter[0], area["north"] + top / per_meter[1], max(1, right - left), max(1, bottom - top), per_meter)
    return (slice(top, max(top + 1, bottom)), slice(left, max(left + 1, right))), mask_of(ring, frame)


def describe(summary, tags, school, layers):
    streets, alleys = (index_streets(summary["lines"], kinds) for kinds in (STREETS, ALLEYS))
    described = []
    kinds = types_of(summary["buildings"], tags, school)
    lines = without_hidden_walks(summary["lines"], [building["ring"] for building in summary["buildings"] if kinds[building["id"]] == "skywalk"])
    for building in without_borrowed_names(without_duplicates(summary["buildings"]), school):
        own_tags = tags.get(building["id"], {})
        kind = kinds[building["id"]]
        spot, inside = window_of(building["ring"], summary["areaMeters"], layers["roofs"].shape)
        photo, covered = window_of(building["ring"], summary["aerialMeters"], layers["aerial"].shape[:2])
        corner = (summary["areaMeters"]["west"] + spot[1].start, summary["areaMeters"]["north"] + spot[0].start)
        name = public_name(building["name"], school, building["id"])
        pitched = is_sloped(name, is_pitched(layers["roofs"][spot], inside) and not has_level_roofs(kind, layers["roofs"][spot], inside), school)
        street = school.get("frontsToward", {}).get(building["name"]) or nearest_street(building, summary["lines"], alleys if kind == "garage" else streets)
        year = re.match(r"\d{4}", own_tags.get("start_date", ""))
        described.append({
            **building,
            "ring": school.get("outlines", {}).get(name, building["ring"]),
            **named_facts(building["name"], school, identity=building["id"]),
            **trusted_scan({key: building[key] for key in ("tiers", "isRoofMeasured")}, school.get("looks", {}).get(name)),
            "type": kind,
            **(flat_roof(building) if kind == "canopy" else {}),
            "pillars": pillars_of(building["ring"], lines, kind),
            **passages_of(name, school),
            "gates": find_gates({**building, "type": kind, "knownGates": school.get("knownGates", {}).get(name, {}).get("spots", [])}, lines),
            "doors": doors_of({**building, "type": kind}, name, school, lambda known: find_doors(known, lines, summary.get("entrances", []), street)),
            "street": street,
            "roofColor": roof_color(layers["aerial"][photo][covered]) if covered.any() else None,
            "isPitched": pitched,
            "roofPitch": roof_pitch(layers["roofs"][spot], inside) if pitched else None,
            "floorMeters": floor_height(building, kind),
            "roofForm": roof_form_of(name, measured_form(building["ring"], inside, (corner, layers["roofs"][spot])), school) if kind in SLOPED_KINDS and (pitched or kind == "house") else None,
            "year": int(year.group()) if year else None,
            "address": school.get("addressFixes", {}).get(name) or address_of(own_tags),
            "isUniversity": is_university(building, own_tags, school),
        })
    return {**summary, "lines": lines, "buildings": described, "signs": [{key: sign[key] for key in ("building", "x", "z", "facing", "title", "address", "scale") if key in sign} for sign in school.get("signs", [])]}


def passages_of(name, school):
    known = [passage for passage in school.get("passages", []) if passage["building"] == name]
    unproven = next((passage for passage in known if not passage.get("evidence")), None)
    if unproven is not None:
        raise ValueError(f"the passage through {name} has no evidence")
    return {"passages": [{key: passage[key] for key in ("ring", "clearance", "columns", "columnShape") if key in passage} for passage in known]} if known else {}


def flat_roof(building):
    return {"eaves": building["roof"], "isRoofMeasured": False, "tiers": [], "roofBoxes": []}


def doors_of(building, name, school, find):
    was_found_on_surveyed_ring = "doors" in building and name in school.get("outlines", {})
    if was_found_on_surveyed_ring:
        return building["doors"]
    return find({**building, "knownDoors": school.get("knownDoors", {}).get(name, {}).get("spots", [])})


def trusted_scan(scanned, look):
    kept = (look or {}).get("roofScan")
    if kept is None:
        return scanned
    return {"tiers": scanned["tiers"] if kept == "tiers" else [], "isRoofMeasured": False}


def public_name(surveyed_name, school, identity):
    fixes = school.get("nameFixes", {})
    return fixes.get(str(identity)) or fixes.get(surveyed_name, surveyed_name)


def named_facts(surveyed_name, school, *, identity=None):
    name = public_name(surveyed_name, school, identity)
    looks = school.get("looks", {})
    return {"name": name, "look": looks.get(name) or looks.get(str(identity))}


def main(school_id):
    root = Path(__file__).resolve().parent.parent
    folder = root / "public/schools" / school_id
    summary = json.loads((folder / "map.json").read_text())
    school = with_outlines_one_way(json.loads((root / "schools" / school_id / "school.json").read_text()))
    area = summary["areaMeters"]
    roofs = np.fromfile(root / "data/raw" / school_id / "roof_scan.i16", "<i2").reshape(area["south"] - area["north"], area["east"] - area["west"]) / 100
    elements = json.loads((root / "data/raw" / school_id / "osm.json").read_text())["elements"]
    tags = tags_of_added(school) | tags_of_parts({element["id"]: element.get("tags", {}) for element in elements}, school)
    layers = {"roofs": roofs, "aerial": np.asarray(Image.open(folder / "aerial.jpg").convert("RGB"))}
    result = describe(summary, tags, school, layers)
    (folder / "map.json").write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
    print("types", Counter(b["type"] for b in result["buildings"]).most_common())
    print("pitched", Counter(b["type"] for b in result["buildings"] if b["isPitched"]).most_common(), "no roof color", sum(b["roofColor"] is None for b in result["buildings"]))


if __name__ == "__main__":
    main(sys.argv[1])
