import json
import math
import shutil
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

import describe_buildings
from abutments import level_approaches
from stacked_decks import settled_decks
from added_buildings import identity_of, with_added_buildings
from alignment import aerial_bounds, source_offset
from carriageways import with_room_between, width_of_lanes
from ground_plan import (KERB_TOLERANCE, REACH, ROAD_KINDS, STREET_KINDS, WALK_KINDS, Canvas, encode_distance, even_verge, kerb_lines, line_field, mask_field, ramp_points, without_grass_scraps, without_potholes,
                         ring_field, round_corners, see_through_canopy)
from aerial_colors import levels_of, streets_of, without_haze
from doors import entrances_in
from dry_walks import raised_walks
from geo import LocalFrame, join_segments
from grading import grade_terrain, with_planting, without_deck_tops, without_seat_heaps, without_wall_spill
from grounds import named_grounds
from ground_kinds import reached_on_foot, slab_grounds
from lawns import crowns_on, ground_colors, judged_where_seen, straight_edges, without_doubtful, without_slivers
from rasters import choose_viewpoint, fill_gaps
from ring_fit import is_within
from roofed_ends import is_even, without_roofed_ends
from roof_cover import bare_roof, eaves_under_ridge, is_clear_roof
from islands import island_field, without_islands
from roof_alignment import moved_elements, shifts_of
from footprints import roof_cells
from gone_buildings import parted_by_gone
from stalls import find_rows
from tree_shapes import FELLED_REACH, all_known_trees, as_seen, planted_spots, with_crown_bases
from trunks import fates_of_added, off_the_road, planting_field
from yards import drives_like_their_yards, pale_yards, sunlit, surface_levels, without_lone_scraps, without_unproven
from ring_fit import kept_inside
from road_lanes import BIKE_LANE_WIDTH, backward_lanes, bike_lanes, crossing_marks, with_usual_crossings
from road_surfaces import lightness, with_seen_surfaces
from roof_boxes import boxes_on_tiers, find_roof_boxes, within_walls, without_cars, without_next_door
from sloped_wings import roofed_parts
from foreign_heights import capped_roof, capped_single_roof, without_crane_arms
from quays import CLOSE_TO_BRIDGE, quay_lines
from outline_direction import signed_area, with_outlines_one_way
from retaining import with_retaining_walls
from shores import rock_mask, rounded_banks, rubble_mask, sand_mask, scatter_rocks, sloping_beach
from scanned_buildings import missing_buildings
from split_footprints import split_ways
from tier_roofs import tier_slope
from standing_parts import set_on_each_other
from tiers import find_tiers, lowest_level

STANDING, GROUND, WATER, BRIDGE = 1, 2, 9, 17
UNMARKED_REACH = 1.1
ROUNDING = 0.01
FLAT_LAYER = 0.35
FLAT_SHARE = 0.45
FEWEST_DECK_POINTS = 5
STEEPEST_STEP = 1.2
AT_THE_WALL = 1.5
SORTED_STANDING = (3, 4, 5, 6)
ROOF = 6
OPEN_WATERS = frozenset({"river", "lake", "lagoon", "harbour"})
TREE_MIN_HEIGHT = 3.5
EVERGREEN_GROUND_SHARE = 0.16
EVERGREEN_TAPER = 0.4
MIN_PAVED_AREA = 80
MASK_PER_METER = 2
CROWN_REACH = 2.2
WIDEST_LANE = 8.0
RAIL_BED = 4
HEIGHT_BITS, HEIGHT_OFFSET = 24, 8000
CONCRETE_SURFACES = ("concrete", "concrete:plates", "concrete:lanes", "paving_stones", "bricks")
UNDER_SEATS = 1.2
OPEN_ROOF_KINDS = ("stadium", "grandstand")
STEEPLED_KINDS = ("church", "chapel", "cathedral")

SMALLEST_STEPPED = 200
LEAST_STOREY = 2.2


class Site(LocalFrame):
    def __init__(self, school, scope):
        super().__init__(school["center"])
        self.base = school["baseElevationMeters"]
        area = scope["areaMeters"]
        self.west, self.east, self.north, self.south = (area[k] for k in ("west", "east", "north", "south"))
        self.width, self.depth = self.east - self.west, self.south - self.north

    def contains(self, x, z):
        return self.west < x < self.east and self.north < z < self.south

    def raster(self, rings, per_meter=1, holes=()):
        image = Image.new("L", (self.width * per_meter, self.depth * per_meter))
        draw = ImageDraw.Draw(image)
        for ring, fill in [(r, 1) for r in rings] + [(h, 0) for h in holes]:
            if len(ring) > 2:
                draw.polygon([((x - self.west) * per_meter, (z - self.north) * per_meter) for x, z in ring], fill=fill)
        return np.asarray(image).astype(bool)


    def window(self, ring):
        xs, zs = [x for x, _ in ring], [z for _, z in ring]
        left, right = (int(np.clip(math.floor(v) - self.west, 0, self.width)) for v in (min(xs) - 2, max(xs) + 3))
        top, bottom = (int(np.clip(math.floor(v) - self.north, 0, self.depth)) for v in (min(zs) - 2, max(zs) + 3))
        image = Image.new("L", (max(1, right - left), max(1, bottom - top)))
        ImageDraw.Draw(image).polygon([(x - self.west - left, z - self.north - top) for x, z in ring], fill=1)
        return (slice(top, max(bottom, top + 1)), slice(left, max(right, left + 1))), np.asarray(image).astype(bool)


def standing_on(tier, tiers):
    return np.logical_or.reduce([np.zeros_like(tier["region"]), *(other["region"] for other in tiers if other["base"] >= tier["top"])]) & tier["region"]


def grid_statistic(site, points, statistic):
    column = np.floor(points[:, 0] - site.west).astype(int)
    row = np.floor(points[:, 2] - site.north).astype(int)
    cell = row * site.width + column
    millimetres = np.round((points[:, 1].astype("f8") + HEIGHT_OFFSET) * 1000).astype("i8")
    ordered = np.sort((cell.astype("i8") << HEIGHT_BITS) | millimetres)
    cells, start, count = np.unique(ordered >> HEIGHT_BITS, return_index=True, return_counts=True)
    pick = {"low": start + count // 10, "median": start + count // 2, "high": start + (count * 9) // 10, "max": start + count - 1}[statistic]
    grid = np.full(site.width * site.depth, np.nan, "f4")
    grid[cells] = (ordered[np.minimum(pick, start + count - 1)] & ((1 << HEIGHT_BITS) - 1)) / 1000 - HEIGHT_OFFSET
    return grid.reshape(site.depth, site.width)


def lowest_standing(site, points, layers):
    column, row = np.floor(points[:, 0] - site.west).astype(int), np.floor(points[:, 2] - site.north).astype(int)
    stands = layers["built"][row, column] & (points[:, 1] > layers["ground"][row, column] + LEAST_STOREY)
    return grid_statistic(site, points[stands], "low")


def looks_evergreen(heights, height, *, is_leafy):
    if float((heights < 1).mean()) >= EVERGREEN_GROUND_SHARE:
        return False
    low, top = ((heights >= 1) & (heights < height * 0.5)).sum(), (heights > height * 0.8).sum()
    return not is_leafy or bool(low > EVERGREEN_TAPER * (low + top))


def find_trees(site, canopy, covers, evidence):
    smooth = ndimage.gaussian_filter(np.where(covers["blocked"], 0, canopy), 1.0)
    peaks = (smooth == ndimage.maximum_filter(smooth, size=9)) & (smooth > TREE_MIN_HEIGHT) & covers["green"]
    mapped = [(x, z) for x, z in evidence["mapped"] if site.contains(x, z)]
    spots, nearby = list(mapped), {}
    for x, z in mapped:
        nearby.setdefault((int(x // 11), int(z // 11)), []).append((x, z))
    candidates = sorted(((smooth[r, c], site.west + c + 0.5, site.north + r + 0.5) for r, c in np.argwhere(peaks)), reverse=True)
    for height, x, z in candidates:
        gap = max(5.0, height * 0.32)
        cell = (int(x // 11), int(z // 11))
        around = (spot for dx in (-1, 0, 1) for dz in (-1, 0, 1) for spot in nearby.get((cell[0] + dx, cell[1] + dz), ()))
        if all(math.hypot(x - px, z - pz) > gap for px, pz in around):
            spots.append((x, z))
            nearby.setdefault(cell, []).append((x, z))
    rows, columns = np.nonzero((canopy > 2.5) & ~covers["walls"])
    distance, owner = cKDTree(spots).query(np.c_[site.west + columns + 0.5, site.north + rows + 0.5], distance_upper_bound=11)
    area = np.bincount(owner[np.isfinite(distance)], minlength=len(spots))
    cloud, base = evidence["cloud"], evidence["ground"]
    reach, nearest = cKDTree(spots).query(cloud[:, [0, 2]], distance_upper_bound=CROWN_REACH, workers=-1)
    close = np.flatnonzero(np.isfinite(reach))
    close = close[np.argsort(nearest[close], kind="stable")]
    starts = np.searchsorted(nearest[close], np.arange(len(spots) + 1))
    trees = []
    for index, (x, z) in enumerate(spots):
        row, column = int(z - site.north), int(x - site.west)
        around = close[starts[index]:starts[index + 1]]
        heights = np.clip(cloud[around, 1] - base[row, column], 0, 34)
        height = float(np.percentile(heights, 98)) if len(heights) > 7 else 0
        is_young = height < 3 or covers["walls"][row, column]
        height = 5.0 if is_young else height
        radius = 1.6 if is_young else min(max(math.sqrt(area[index] / math.pi), height * 0.14), height * 0.62, 11)
        is_evergreen = not is_young and height > 5 and looks_evergreen(heights, height, is_leafy=evidence["isLeafy"])
        trees.append({"x": round(x, 1), "z": round(z, 1), "height": round(height, 1), "crownRadius": round(radius, 1),
                      "species": known_species(evidence["known"], x, z) or ("evergreen" if is_evergreen else "broadleaf"), "isMapped": index < len(mapped)})
    return trees


def without_felled(trees, felled):
    return [tree for tree in trees if all(math.hypot(tree["x"] - gone["x"], tree["z"] - gone["z"]) > FELLED_REACH for gone in felled)]


def known_species(known, x, z):
    return next((tree["species"] for tree in known if math.hypot(tree["x"] - x, tree["z"] - z) < 5), None)


def ways(osm, site):
    for element in osm["elements"]:
        tags = element.get("tags", {})
        if element["type"] == "way" and element.get("geometry"):
            yield element["id"], tags, [site.local(p["lon"], p["lat"]) for p in element["geometry"] if p]
        if element["type"] == "relation":
            outer = [[site.local(p["lon"], p["lat"]) for p in member["geometry"] if p]
                     for member in element.get("members", []) if member.get("role") == "outer" and member.get("geometry")]
            for ring in join_segments(outer):
                yield element["id"], tags, ring


ROAD_WIDTHS = {"primary": 14, "secondary": 13, "tertiary": 11, "unclassified": 9, "residential": 8, "service": 5,
               "pedestrian": 5, "footway": 2.6, "path": 2.4, "cycleway": 3, "steps": 2.8}


STEPS_REACH = 4


HIGHEST_OVER_RIVER = 3


def river_points(water, level):
    return water[water[:, 1] < level + HIGHEST_OVER_RIVER]


def is_open_water(tags, ring):
    return tags.get("water") in OPEN_WATERS and math.dist(ring[0], ring[-1]) < 1


def crafted_buildings(places):
    made = [p for p in places if p["detail"] == "crafted" and "osm" in p]
    return {identity for p in made for identity in [p["osm"]["id"], *p.get("madeOf", [])]}


def under_stands(ground, seats, stands):
    return np.where(stands & ~np.isnan(seats), np.minimum(ground, seats - UNDER_SEATS), ground)


def cut_terrain(site, ground, cuts):
    lowered = ground.copy()
    for cut in cuts:
        inside = site.raster([cut["ring"]])
        lowered[inside] = np.minimum(lowered[inside], cut["height"])
    return lowered


def facade_of(school, tags):
    matches = [style for style, names in school["facades"].items() if tags.get("name") in names]
    return matches[0] if matches else school["defaultFacade"]


def measured_width(line, flights):
    near = [flight["width"] for flight in flights if line["kind"] == "steps" and min(math.dist(flight["at"], point) for point in line["points"]) < STEPS_REACH]
    return near[0] if near else None


def is_open_lot(tags):
    return tags.get("amenity") == "parking" and "building" not in tags and tags.get("parking") != "multi-storey"


def poured_lots(features):
    return [ring for _, tags, ring in features if is_open_lot(tags) and tags.get("surface") in CONCRETE_SURFACES]


def tarred_part(lots, poured, asked):
    return np.maximum(np.minimum(lots, -poured), asked)


def with_measured_streets(elements, fixes):
    repeated = sorted(way for way, times in Counter(fix["way"] for fix in fixes).items() if times > 1)
    if repeated:
        raise ValueError(f"streetFixes corrects a way more than once, join the entries into one: {repeated}")
    tags_of = {fix["way"]: fix.get("tags", {}) for fix in fixes}
    missing = tags_of.keys() - {element["id"] for element in elements if element["type"] == "way"}
    if missing:
        raise ValueError(f"streetFixes names ways that are not in the public map: {sorted(missing)}")
    return [{**element, "tags": {**element.get("tags", {}), **tags_of[element["id"]]}} if element["type"] == "way" and element["id"] in tags_of else element
            for element in elements]


def with_measured_paths(features, fixes, added):
    path_of = {fix["way"]: [tuple(point) for point in fix["path"]] for fix in fixes if "path" in fix}
    moved = [(identity, tags, path_of.get(identity, points)) for identity, tags, points in features]
    return moved + [(identity_of_added(index, walk), walk["tags"], [tuple(point) for point in walk["path"]]) for index, walk in enumerate(added)]


def identity_of_added(index, walk):
    return identity_of(walk["path"][:-1]) if "building" in walk["tags"] else -1 - index


def with_usual_surface(elements, usual):
    if usual is None:
        return elements
    is_unknown = lambda tags: tags.get("highway") in ROAD_KINDS and "surface" not in tags
    return [{**element, "tags": {**element["tags"], "surface": usual["surface"]}} if element["type"] == "way" and is_unknown(element.get("tags", {})) else element
            for element in elements]


def placed_by_hand(school, crafted, elements):
    named = school.get("outlines", {}).keys()
    split = {part["of"] for part in school.get("splitFootprints", [])}
    return crafted | split | {element["id"] for element in elements if element["type"] == "way" and (element.get("tags", {}).get("name") in named or str(element["id"]) in named)}


def painted_stalls(rows):
    return [{name: value for name, value in row.items() if name != "evidence"} for row in rows]


def brick_patterns(school):
    patterns = school.get("brickPatterns")
    if patterns is None:
        return {}
    areas = [{name: value for name, value in area.items() if name != "evidence"} for area in patterns["areas"]]
    return {"brickPatterns": {"colors": patterns["colors"], "areas": areas}}


def paved_rings(school, surface):
    return [area["ring"] for area in school.get("pavedAreas", []) if area.get("surface", "concrete") == surface]


def line_width(line):
    lanes = line["lanes"] or 0
    if line.get("junction") == "roundabout" and line["kind"] in STREET_KINDS:
        return width_of_lanes(lanes)
    try:
        tagged = float(line["width"])
    except (TypeError, ValueError):
        tagged = math.inf
    if tagged <= max(lanes, 2) * WIDEST_LANE:
        return tagged
    if line["kind"] in STREET_KINDS and lanes > 2:
        return width_of_lanes(lanes) + BIKE_LANE_WIDTH * len(line.get("bikeLanes", []))
    return ROAD_WIDTHS.get(line["kind"].removesuffix("_link"), 2.4)


def aerial_colors(site, school, scope, root):
    size = (site.width * MASK_PER_METER, site.depth * MASK_PER_METER)
    west, east, north, south = (aerial_bounds(site, scope["dataBounds"], school)[edge] for edge in ("west", "east", "north", "south"))
    aerial = Image.open(root / "public/schools" / school["id"] / "aerial.jpg")
    ratio = (aerial.width / (east - west), aerial.height / (south - north))
    crop = aerial.transform(size, Image.AFFINE, (ratio[0] / MASK_PER_METER, 0, (site.west - west) * ratio[0],
                                                0, ratio[1] / MASK_PER_METER, (site.north - north) * ratio[1]), Image.BILINEAR)
    return np.asarray(crop)


def read_greenness(colors):
    red, green, blue = (ndimage.gaussian_filter(colors[..., c].astype("f4"), 2.2) for c in range(3))
    planted = ((2 * green - red - blue) / (red + green + blue + 1) > 0.055) & (green < 178)
    brightness = (red + green + blue) / 3
    is_paved = ~planted & (red - blue < 0.24 * brightness) & (brightness > 118)
    is_shaded = brightness < 78
    nearest = ndimage.distance_transform_edt(is_shaded, return_distances=False, return_indices=True)
    paved = is_paved[tuple(nearest)]
    patches, count = ndimage.label(paved)
    sizes = np.bincount(patches.ravel(), minlength=count + 1)
    paved &= sizes[patches] > MIN_PAVED_AREA * MASK_PER_METER**2
    return planted, ~paved


def only_real_lawns(paved, roads, covers):
    grass = (paved <= 0) & (roads <= 0)
    taken = covers["standing"] | covers["water"].repeat(MASK_PER_METER, 0).repeat(MASK_PER_METER, 1)
    kept = without_doubtful(without_slivers(grass, taken) & ~taken, covers["inSight"], covers["leafy"]) | (grass & taken)
    is_cleared = ndimage.binary_dilation(grass & ~kept, iterations=2) & ~ndimage.binary_dilation(kept, iterations=2)
    return np.where(is_cleared | (grass & ~kept), np.maximum(paved, KERB_TOLERANCE), paved)


def classify_ground(site, planted, covers):
    canvas = Canvas(site.west, site.north, site.width, site.depth)
    lines = covers["lines"]
    canopy = ndimage.binary_dilation(covers["canopy"], iterations=1).repeat(MASK_PER_METER, 0).repeat(MASK_PER_METER, 1)
    planted = ndimage.median_filter(see_through_canopy(planted, canopy).astype("u1"), size=9).astype(bool)
    streets = [line for line in lines if line["kind"] in STREET_KINDS]
    drives = [line for line in lines if line["kind"] == "service"]
    walks = [line for line in lines if line["kind"] not in ROAD_KINDS]
    kerbside = round_corners(canvas, line_field(canvas, streets), streets)
    lots = ring_field(canvas, covers["parking"])
    islands = island_field(canvas, lots, covers["colors"], covers["trees"])
    lots = np.maximum(without_islands(lots, islands), ring_field(canvas, covers["asphalt"]))
    kerbed = np.maximum(kerbside, lots)
    planted = straight_edges(planted)
    roads = without_potholes(canvas, np.maximum(kerbed, line_field(canvas, drives)), covers["trees"])
    paved = np.maximum(mask_field(~planted), line_field(canvas, walks))
    plazas = ring_field(canvas, covers["plazas"])
    paved = np.where((roads < 0) & (roads > -REACH), np.maximum(even_verge(paved), line_field(canvas, walks)), paved)
    paved = np.maximum(without_islands(paved, np.where(roads < 0, islands, -REACH)), plazas)
    ballast = line_field(canvas, [{**rail, "width": RAIL_BED, "tunnel": False} for rail in covers["rails"]])
    paved = with_planting(only_real_lawns(paved, np.maximum(roads, ballast), covers), ring_field(canvas, covers["beds"]))
    bridges = line_field(canvas, [{"width": RAIL_BED, **line, "bridge": False, "tunnel": False} for line in lines + covers["rails"] if line["bridge"]]) > -CLOSE_TO_BRIDGE
    halls, proof = covers["standing"], covers["proof"]
    slabs = slab_grounds(canvas, lines, covers["plazas"])
    firm = (np.maximum.reduce([roads, ballast, plazas, line_field(canvas, walks)]) > 0) | halls
    paved = without_unproven(paved, (paved > 0) & ~firm, {"firm": firm, "grass": (paved <= 0) & (roads <= 0) & ~halls, "proof": proof})
    paved = with_planting(only_real_lawns(paved, np.maximum(roads, ballast), covers), ring_field(canvas, covers["beds"]))
    shores = classify_shores({**covers, "planted": planted, "crossed": bridges | (ballast > 0), "hard": np.maximum(roads, line_field(canvas, walks)) > 0})
    sand, rocks = mask_field(shores["sand"]), mask_field(shores["rocks"])
    paved = without_grass_scraps(canvas, np.maximum.reduce([paved, sand, rocks]), roads, covers["trees"])
    laid = (ballast > 0) | halls | shores["sand"] | shores["rocks"]
    paved, roads = without_lone_scraps(paved, laid | (roads > 0)), without_lone_scraps(roads, laid | (paved > 0))
    hard = (paved > 0) & ~shores["sand"] & ~shores["rocks"]
    quays = quay_lines(canvas, {"water": covers["water"], "ground": covers["untouched"], "paved": hard, "colors": covers["colors"], "bridges": bridges}, covers["waterLevel"])
    yard = hard & (roads <= 0) & ~slabs & ~halls
    yard &= ~reached_on_foot(yard, {"slabs": hard & slabs & (roads <= 0) & ~halls, "road": roads > 0, "grass": ~hard & (roads <= 0) & ~halls})
    pale = pale_yards(yard, lightness(covers["colors"]).astype("f4"), sunlit(covers["colors"], proof))
    lines = drives_like_their_yards(canvas, lines, covers["guessed"], {"yard": yard, "pale": pale})
    drives = [line for line in lines if line["kind"] == "service"]
    concrete = line_field(canvas, [line for line in streets + drives if line["surface"] in CONCRETE_SURFACES])
    poured = ring_field(canvas, covers["poured"])
    concrete = np.maximum(concrete, np.minimum(lots, poured))
    asphalt = np.maximum(line_field(canvas, [line for line in streets + drives if line["surface"] not in CONCRETE_SURFACES]), tarred_part(lots, poured, ring_field(canvas, covers["asphalt"])))
    hidden = covers["hidden"].repeat(MASK_PER_METER, 0).repeat(MASK_PER_METER, 1)
    kerbs = [[[round(x, 2), round(z, 2)] for x, z in line] for line in kerb_lines(canvas, roads, kerbed, hidden)]
    grounds = {"lots": (lots > 0) & (kerbside <= 0) & (line_field(canvas, drives) <= 0), "open": roads > 0}
    stalls = [row for ring in covers["parking"] for row in find_rows(canvas, [list(point) for point in ring[:-1]], covers["colors"], grounds)]
    ramps = ramp_points(canvas, roads, [line for line in lines if line["kind"] in WALK_KINDS])
    cover = Image.merge("RGB", [Image.fromarray(encode_distance(field)) for field in (paved, roads, ballast)])
    levels = surface_levels(encode_distance(concrete - np.maximum(asphalt, -REACH / 2)), {"road": roads > 0, "yard": yard, "pale": pale, "slabs": hard & (roads <= 0) & ~halls & ~yard})
    return {"lines": lines, "cover": cover, "surfaces": Image.merge("RGB", [Image.fromarray(level) for level in (levels, encode_distance(sand), encode_distance(rocks))]), "rocks": scatter_rocks(shores["rocks"], (site.west, site.north), MASK_PER_METER, covers["rockShores"] or "boulders", ground=covers["shaped"]), "kerbs": kerbs, "ramps": ramps, "stalls": stalls, "quays": quays, "planting": planting_field(canvas, kerbed, lines)}


def classify_shores(covers):
    water, built = (covers[name].repeat(MASK_PER_METER, 0).repeat(MASK_PER_METER, 1) for name in ("water", "built"))
    sand = sand_mask(covers["beaches"], water, built | covers["hard"], MASK_PER_METER)
    if covers["rockShores"] is None:
        return {"sand": sand, "rocks": np.zeros(sand.shape, bool)}
    layers = {"water": water, "taken": sand | built | covers["hard"], "planted": covers["planted"], "colors": covers["colors"]}
    if covers["rockShores"] == "boulders":
        return {"sand": sand, "rocks": rock_mask(layers, MASK_PER_METER)}
    rubble = rubble_mask({**layers, "taken": layers["taken"] | covers["crossed"], "ground": covers["untouched"]}, MASK_PER_METER)
    return {"sand": sand, "rocks": rubble}


def lane_count(tags):
    lanes = tags.get("lanes", "")
    return int(lanes) if lanes.isdigit() else None


def bridge_looks(rows, features):
    bridges = {way for way, tags, _ in features if tags.get("bridge") == "yes"}
    unknown = [row["way"] for row in rows if row["way"] not in bridges]
    if unknown:
        raise RuntimeError(f"bridgeLooks names ways that are not bridges on the public map: {unknown}")
    return {row["way"]: {"bridgeLook": row["look"]} for row in rows}


def deck_heights(points, cloud):
    dense = []
    for (x0, z0), (x1, z1) in zip(points, points[1:]):
        steps = max(1, round(math.hypot(x1 - x0, z1 - z0) / 4))
        dense += [(x0 + (x1 - x0) * i / steps, z0 + (z1 - z0) * i / steps) for i in range(steps)]
    dense.append(tuple(points[-1]))
    deck = []
    for x, z in dense:
        near = cloud[(np.abs(cloud[:, 0] - x) < 2.5) & (np.abs(cloud[:, 2] - z) < 2.5), 1]
        deck.append([round(x, 2), round(float(np.median(near)), 2) if len(near) > 2 else None, round(z, 2)])
    return deck


def beside_line(points, cloud, reach):
    xs, zs = [x for x, _ in points], [z for _, z in points]
    return cloud[(cloud[:, 0] > min(xs) - reach) & (cloud[:, 0] < max(xs) + reach) & (cloud[:, 2] > min(zs) - reach) & (cloud[:, 2] < max(zs) + reach)]


def unmarked_deck_heights(points, cloud):
    cloud = beside_line(points, cloud, UNMARKED_REACH + ROUNDING)
    deck = []
    for x, _, z in deck_heights(points, cloud[:0]):
        near = np.sort(cloud[np.hypot(cloud[:, 0] - x, cloud[:, 2] - z) < UNMARKED_REACH, 1])
        layers = np.searchsorted(near, near + FLAT_LAYER, side="right") - np.arange(len(near))
        is_flat = len(near) >= FEWEST_DECK_POINTS and layers.max() >= len(near) * FLAT_SHARE
        first = int(np.argmax(layers)) if is_flat else 0
        deck.append([x, round(float(np.median(near[first:first + layers[first]])), 2) if is_flat else None, z])
    return deck


def ends_of(deck):
    return [(x, height, z) for x, height, z in (deck[0], deck[-1])]


def open_walkways(decks, rings, stairs=frozenset()):
    touches_wall = lambda deck: any(is_within((x, z), ring, slack=AT_THE_WALL) for x, _, z in ends_of(deck) for ring in rings)
    even = {index: deck for index, deck in enumerate(decks) if any(height is not None for _, height, _ in deck) and is_even(deck, is_stair=index in stairs)}
    found = {index for index, deck in even.items() if not touches_wall(deck)}
    meets = lambda a, b: any((ax, az) == (bx, bz) and ay is not None and by is not None and abs(ay - by) < STEEPEST_STEP for ax, ay, az in ends_of(a) for bx, by, bz in ends_of(b))
    while True:
        linked = {index for index, deck in even.items() if index not in found and any(meets(deck, even[other]) for other in found)}
        if not linked:
            return found
        found |= linked


def with_shared_ends(lines):
    spot = lambda row: (row[0], row[2])
    known = {spot(row): row[1] for line in lines for row in (line["deck"][0], line["deck"][-1]) if row[1] is not None}
    ended = lambda row: [row[0], known.get(spot(row)) if row[1] is None else row[1], row[2]]
    return [{**line, "deck": [ended(line["deck"][0]), *line["deck"][1:-1], ended(line["deck"][-1])]} for line in lines]


def longest_edge(ring):
    edges = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(ring, [*ring[1:], ring[0]])]
    return max(edges, key=lambda edge: math.hypot(*edge))


def plain_kinds(kinds):
    return np.where(np.isin(kinds, SORTED_STANDING), STANDING, kinds)


def read_cloud(site, scope, path, offset):
    points = np.load(path, mmap_mode="r")
    origin_x, origin_z = site.local(scope["dataBounds"]["west"], scope["dataBounds"]["south"])
    x = origin_x - offset[0] + np.asarray(points[:, 0]) * site.scale
    z = origin_z - offset[1] - np.asarray(points[:, 1]) * site.scale
    inside = (x > site.west) & (x < site.east) & (z > site.north) & (z < site.south)
    return np.c_[x[inside], np.asarray(points[:, 2])[inside] - site.base, z[inside], np.asarray(points[:, 3])[inside]].astype("f4")


def publish_aerial(raw, out, streets, *, extent):
    if extent is None:
        shutil.copyfile(raw / "aerial.jpg", out / "aerial.jpg")
        return
    photo = Image.open(raw / "aerial.jpg").convert("RGB")
    without_haze(photo, levels_of(photo, extent, streets)).save(out / "aerial.jpg", quality=90)


def main(school_id):
    root = Path(__file__).resolve().parent.parent
    school = with_outlines_one_way(json.loads((root / "schools" / school_id / "school.json").read_text()))
    scope = json.loads((root / "schools" / school_id / "scope.json").read_text())
    places = json.loads((root / "schools" / school_id / "places.json").read_text())["places"]
    crafted = crafted_buildings(places)
    raw, out = root / "data/raw" / school_id, root / "public/schools" / school_id
    out.mkdir(parents=True, exist_ok=True)
    site = Site(school, scope)
    cloud = read_cloud(site, scope, raw / "lidar.npy", source_offset(school, "lidar"))
    roofs = cloud[cloud[:, 3] == ROOF][:, [0, 2]]
    scan = roof_cells(cloud, site), (site.west, site.north)
    cloud = np.c_[cloud[:, :3], plain_kinds(cloud[:, 3])]
    kind = cloud[:, 3]
    osm = json.loads((raw / "osm.json").read_text())
    measured = with_measured_streets(osm["elements"], school.get("streetFixes", []))
    surfaced_ways = {element["id"] for element in measured if "surface" in element.get("tags", {})}
    osm = {**osm, "elements": with_usual_surface(measured, school.get("usualRoadSurface"))}
    shifts = shifts_of(osm["elements"], site, scan, fixed=placed_by_hand(school, crafted, osm["elements"]))
    osm = {**osm, "elements": moved_elements(osm["elements"], shifts, site)}
    print("outlines moved onto their roofs", len(shifts), Counter(shifts.values()).most_common(6))
    publish_aerial(raw, out, streets_of(ways(osm, site)), extent=aerial_bounds(site, scope["dataBounds"], school) if school["sources"].get("isHazy") else None)
    mapped = with_measured_paths(ways(osm, site), school.get("streetFixes", []), school.get("addedWalks", []))
    features = [f for f in with_added_buildings(split_ways(mapped, school), school) if any(site.contains(x, z) for x, z in f[2])]

    footprints = [(i, t, r[:-1]) for i, t, r in features if "building" in t and len(r) > 3]
    if school["sources"].get("addsMissingBuildings"):
        footprints += [(i, t, r[:-1]) for i, t, r in missing_buildings(site, roofs, site.raster([r for _, _, r in footprints], 2))]
    footprints, torn_down = parted_by_gone(footprints, school)
    built = site.raster([r for _, _, r in footprints])
    not_a_tree = built | site.raster([r for _, _, r in torn_down])
    water_level = float(np.median(cloud[kind == WATER, 1]))
    ground = ndimage.median_filter(fill_gaps(grid_statistic(site, cloud[kind == GROUND], "median")), size=3)
    ground = without_deck_tops(ground, [inside for inside in (site.raster([r]) for _, t, r in footprints if describe_buildings.is_ramp(t)) if inside.any()])
    ground = without_wall_spill(ground, built)
    ground = grade_terrain(site, ndimage.gaussian_filter(ground, 0.7), school.get("terrainGrades", []))
    ground, retaining_walls = with_retaining_walls(site, ground, school.get("retainingWalls", []))
    river = ndimage.binary_closing(~np.isnan(grid_statistic(site, river_points(cloud[kind == WATER], water_level), "median")), iterations=5)
    for identity, tags, ring in features:
        if is_open_water(tags, ring):
            river |= site.raster([ring])
    untouched = ground
    ground = rounded_banks(ground, river, water_level)
    beaches = [r[:-1] for _, t, r in features if t.get("natural") in ("beach", "sand")]
    ground = sloping_beach(ground, river, site.raster(beaches), water_level)
    top = grid_statistic(site, cloud[(kind == STANDING) | (kind == GROUND)], "high")
    canopy = np.nan_to_num(top - ground, nan=0)
    near_building = ndimage.binary_dilation(built, iterations=1)
    colors = aerial_colors(site, school, scope, root)
    greenery, planted = read_greenness(colors)
    walls = ndimage.binary_dilation(built, iterations=2)
    covers = {"blocked": ndimage.binary_dilation(not_a_tree, iterations=4) | river, "walls": walls, "green": ndimage.binary_dilation(greenery[::MASK_PER_METER, ::MASK_PER_METER], iterations=2)}
    mapped = [site.local(e["lon"], e["lat"]) for e in osm["elements"] if e["type"] == "node" and e.get("tags", {}).get("natural") == "tree"]
    known_trees = all_known_trees(school)
    standing = without_felled(find_trees(site, np.clip(canopy, 0, 34), covers, {"mapped": planted_spots(mapped, school), "known": known_trees, "cloud": cloud, "ground": ground, "isLeafy": school["sources"].get("isLeafy", False)}), school.get("felledTrees", []))
    trees = as_seen(with_crown_bases(standing, cloud), known_trees)

    lowest, bare = lowest_standing(site, cloud[(kind == STANDING) | (kind == GROUND)], {"ground": ground, "built": built}), top.copy()
    buildings, flattened, settled = [], np.zeros(built.shape, bool), np.full(built.shape, np.nan)
    for identity, tags, ring in footprints:
        window, inside = site.window(ring)
        if not inside.any():
            continue
        ground_here = ground[window]
        floor = float(np.percentile(ground_here[inside], 8))
        bare[window] = bare_roof(bare[window], lowest[window], inside, floor=floor, has_steeple=tags["building"] in STEEPLED_KINDS or tags.get("amenity") == "place_of_worship")
        roof_here = bare[window]
        core = ndimage.binary_erosion(inside)
        heights = roof_here[core if core.sum() > 20 else inside]
        heights = heights[~np.isnan(heights)]
        if len(heights) < 8:
            continue
        raised = school["heightsMeters"].get(tags.get("name"))
        if raised is not None:
            heights = np.full(len(heights), floor + raised)
        if np.percentile(heights, 50) - floor < 1.5:
            continue
        rim = roof_here[inside & ~ndimage.binary_erosion(inside, iterations=3)]
        rim = heights if raised is not None else rim[~np.isnan(rim)]
        rim = rim[rim > floor + 2] if (rim > floor + 2).any() else heights
        ring = ring if signed_area(ring) > 0 else ring[::-1]
        eaves = float(np.percentile(rim, 45))
        is_open = tags["building"] in OPEN_ROOF_KINDS
        measured = fill_gaps(np.where(inside, roof_here, np.nan)) if raised is None and not is_open else None
        kind_here = describe_buildings.type_of({"id": identity, "name": tags.get("name"), "kind": tags["building"], "ring": ring, "eaves": eaves, "ground": floor}, tags, school)
        is_stepped = measured is not None and not describe_buildings.has_one_roof(kind_here, measured, inside)
        caps = [(site.raster([cap["ring"]])[window], cap["height"]) for cap in school.get("roofCaps", []) if cap["building"] == identity]
        if measured is not None and not is_stepped:
            eaves = eaves_under_ridge(measured, inside, rim=eaves)
            settled[window] = capped_single_roof(settled[window], measured, {"inside": inside, "caps": caps})
        if is_stepped:
            measured = capped_roof(measured, caps)
        if is_stepped and identity not in crafted and inside.sum() > SMALLEST_STEPPED:
            measured = without_crane_arms(measured, inside)
            measured = without_next_door(measured, inside, np.where(built[window], roof_here, np.nan), eaves)
            standing = inside & (measured - ground_here > LEAST_STOREY)
            eaves = lowest_level(measured, standing, eaves) if standing.any() else eaves
        tiers = [] if not is_stepped else find_tiers(measured, inside, eaves)
        shift_x, shift_z = window[1].start + site.west, window[0].start + site.north
        slope_of = lambda region, corners, seen: tier_slope(measured, region, [[c + shift_x, r + shift_z] for c, r in corners], shift=(shift_x, shift_z), seen=seen)
        seen_roof = school.get("looks", {}).get(tags.get("name"), {}).get("roof")
        tiers = [part for tier in tiers for part in roofed_parts(tier, measured, slope_of, on_top=standing_on(tier, tiers), seen=seen_roof)]
        for tier in tiers:
            flattened[window] |= ndimage.binary_dilation(tier["region"], iterations=2)
        boxes = []
        if is_stepped and identity not in crafted:
            deck = inside & ~flattened[window]
            direction = longest_edge(ring)
            boxes, calm = find_roof_boxes(np.where(deck, measured, eaves), deck, eaves, direction=direction)
            boxes += boxes_on_tiers(measured, [tier for tier in tiers if tier["slope"] is None], direction=direction)
            boxes = without_cars(boxes, kind_here)
            settled[window] = np.where(deck, calm, settled[window])
        standing_rings = set_on_each_other([{**tier, "ring": [(c + shift_x, r + shift_z) for c, r in tier["ring"]]} for tier in tiers], ring)
        buildings.append({"tiers": [{"ring": [[round(float(x), 2), round(float(z), 2)] for x, z in outline], "base": round(tier["base"], 2), "top": round(tier["top"], 2), "slope": tier["slope"]} for tier, outline in zip(tiers, standing_rings)],
                          "roofBoxes": [{"ring": [[round(float(x), 2), round(float(z), 2)] for x, z in within_walls([(x + shift_x, z + shift_z) for x, z in box["ring"]], ring)], "base": round(box["base"], 2), "top": round(box["top"], 2)} for box in boxes],
                          "id": identity, "name": tags.get("name"), "levels": tags.get("building:levels"), "kind": tags["building"],
                          "ring": [[round(x, 2), round(z, 2)] for x, z in ring],
                          "ground": round(floor, 2), "facade": facade_of(school, tags), "eaves": round(eaves, 2),
                          "isLandmark": identity in crafted, "isRoofMeasured": raised is None, "isRoofClear": is_clear_roof(top[window], lowest[window], inside), "isOpenRoof": is_open,
                          "roof": round(float(np.percentile(heights, 50)), 2), "roofHigh": round(float(np.percentile(heights, 96)), 2)})

    looks = bridge_looks(school.get("bridgeLooks", []), features)
    lines = [{"kind": t["highway"], "bridge": t.get("bridge") == "yes", "surface": t.get("surface"), "width": t.get("width"),
              "footway": t.get("footway"), "lanes": lane_count(t), "lanesBackward": backward_lanes(t), "bikeLanes": bike_lanes(t), "junction": t.get("junction"), "oneway": t.get("oneway") in ("yes", "-1") or t.get("junction") == "roundabout", "crossing": crossing_marks(t), "name": t.get("name"), "tunnel": "tunnel" in t or t.get("indoor") == "yes",
              "points": [[round(x, 2), round(z, 2)] for x, z in r], **looks.get(way, {})} for way, t, r in features if "highway" in t]
    lines = with_usual_crossings(lines)
    if "roadsFromAerial" in school:
        held = {fix["way"] for fix in school.get("streetFixes", []) if "surface" in fix.get("tags", {})}
        lines = with_seen_surfaces(lines, [way for way, t, _ in features if "highway" in t], colors, {"look": school["roadsFromAerial"], "corner": (site.west, site.north), "per_meter": MASK_PER_METER, "held": held})
    rails = [{"bridge": t.get("bridge") == "yes", "points": [[round(x, 2), round(z, 2)] for x, z in r], **looks.get(way, {})} for way, t, r in features if "railway" in t]
    decks = cloud[kind == BRIDGE]
    for line in lines + rails:
        if line["bridge"]:
            line["deck"] = deck_heights(line["points"], decks)
    spans = [line for line in lines + rails if line["bridge"]]
    for line, clear in zip(spans, settled_decks(spans)):
        line["deck"] = clear["deck"]
    unmarked = [line for line in lines + rails if line["bridge"] and all(height is None for _, height, _ in line["deck"])]
    standing_points = cloud[kind == STANDING]
    found = [without_roofed_ends(unmarked_deck_heights(line["points"], standing_points)) for line in unmarked]
    stairs = {index for index, line in enumerate(unmarked) if line.get("kind") == "steps"}
    for index in open_walkways(found, [building["ring"] for building in buildings], stairs):
        unmarked[index]["deck"] = found[index]
    for line, joined in zip(spans, settled_decks(with_shared_ends(spans))):
        line["deck"] = joined["deck"]
    out.mkdir(parents=True, exist_ok=True)
    parking = [r for _, t, r in features if is_open_lot(t)]
    in_sight, crowns = ground_colors(colors), crowns_on(site, colors.shape[:2], trees)
    covers = {"proof": in_sight["paving"] & ~crowns, "canopy": ndimage.binary_opening((canopy > 3) & ~near_building), "parking": parking, "poured": poured_lots(features), "asphalt": paved_rings(school, "asphalt"), "colors": colors, "standing": site.raster([building["ring"] for building in buildings], MASK_PER_METER), "leafy": in_sight["grass"] | crowns, "inSight": judged_where_seen(**in_sight, crowns=crowns), "trees": trees, "lines": lines, "rails": rails, "hidden": built | river, "water": river, "untouched": untouched, "shaped": ground, "waterLevel": water_level, "built": built, "beaches": site.raster(beaches, MASK_PER_METER), "rockShores": school["sources"].get("rockShores"), "plazas": paved_rings(school, "concrete"), "beds": [area["ring"] for area in school.get("plantedAreas", [])]}
    for line in lines:
        line["width"] = measured_width(line, school.get("stepWidths", [])) or line_width(line)
    lines = with_room_between(lines)
    covers = {**covers, "lines": lines, "guessed": [way not in surfaced_ways for way, t, _ in features if "highway" in t]}
    plan = classify_ground(site, planted, covers)
    lines = plan["lines"]
    canvas = Canvas(site.west, site.north, site.width, site.depth)
    for fate in fates_of_added(canvas, school.get("addedTrees", []), {"standing": trees, "taken": plan["planting"]}):
        print("added tree", fate)
    trees = off_the_road(canvas, trees, plan["planting"])
    plan["cover"].save(out / "ground.png")
    plan["surfaces"].save(out / "roads.png")
    blocked = built | river | (canopy > 2.5)
    views = []
    for place in places:
        view, half = place.get("spot"), 0
        if view is None:
            ring = next((r for i, _, r in features if i == place["osm"]["id"]), None)
            if ring is None:
                raise RuntimeError(f"place {place['id']} has no footprint in the map data")
            xs, zs = [x for x, _ in ring], [z for _, z in ring]
            half = max(max(xs) - min(xs), max(zs) - min(zs)) / 2
            view = choose_viewpoint(((min(xs) + max(xs)) / 2 - site.west, (min(zs) + max(zs)) / 2 - site.north, half), blocked)
            if view is None:
                raise RuntimeError(f"no open ground to look at {place['id']} from")
            view = {**view, "x": round(view["x"] + site.west, 1), "z": round(view["z"] + site.north, 1), "heading": round(view["heading"], 3)}
        views.append({"id": place["id"], "name": place["name"], "note": place["note"], "detail": place["detail"], **view})
    print("river cells", int(river.sum()), "bridges", [(l["kind"], l["name"], [d[1] for d in l["deck"]][:6]) for l in lines if l["bridge"]])
    ground = under_stands(cut_terrain(site, ground, school.get("terrainCuts", [])), bare, site.raster([b["ring"] for b in buildings if b["isOpenRoof"]]))
    ground = without_seat_heaps(ground, [stand for stand in (site.raster([b["ring"]]) for b in buildings if b["isOpenRoof"]) if stand.any()])
    ground = level_approaches(ground, [*lines, *({"width": RAIL_BED, **rail} for rail in rails)], (site.west, site.north))
    ground = raised_walks(ground, lines, Canvas(site.west, site.north, site.width, site.depth), water_level)
    np.clip(np.round(ground * 100), -32000, 32000).astype("<i2").tofile(out / "terrain.i16")
    roof = fill_gaps(np.where(built, np.maximum(bare, ground), np.nan)) if built.any() else ground
    for target, cover in ((raw / "roof_scan.i16", roof), (out / "roofs.i16", np.where(np.isnan(settled), roof, settled))):
        ndimage.median_filter(np.where(flattened, ground, cover), size=3).__mul__(100).round().astype("<i2").tofile(target)
    summary = {"id": school["id"], "name": school["name"], "signColors": school["signColors"], "water": school["water"], "terrainCuts": [cut["ring"] for cut in school.get("terrainCuts", [])],
               "aerialMeters": aerial_bounds(site, scope["dataBounds"], school), "areaMeters": scope["areaMeters"], "places": views, "grounds": named_grounds(features, school.get("grounds", [])), "waterLevel": round(water_level, 2), "buildings": buildings,
               "trees": trees, "lines": lines, "rails": rails, "entrances": entrances_in(osm["elements"], site.local), "kerbs": plan["kerbs"], "ramps": plan["ramps"], "stalls": plan["stalls"] + painted_stalls(school.get("paintedStalls", [])), "rocks": plan["rocks"], "quays": plan["quays"], "retainingWalls": retaining_walls,
               **brick_patterns(school),
               "lots": [[[round(x, 2), round(z, 2)] for x, z in ring[:-1]] for ring in parking]}
    (out / "map.json").write_text(json.dumps(summary, ensure_ascii=False, separators=(",", ":")))
    print("buildings", len(buildings), "trees", len(trees), Counter((t["species"], t["isMapped"]) for t in trees), "lines", len(lines), "rails", len(rails), "water", water_level)
    describe_buildings.main(school_id)
    print("ground range", ground.min(), ground.max(), "water tags", [(i, t.get("natural"), t.get("water")) for i, t, _ in features if t.get("natural") == "water" or "waterway" in t])


if __name__ == "__main__":
    main(sys.argv[1])
