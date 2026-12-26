import math

from ring_fit import is_within, nearest_on, walls_of

KINDS = ("bridge", "corridor")
ROADS = ("service", "residential", "tertiary", "secondary", "primary", "unclassified")
LAYOUTS = {"skywalk": {"spacing": 16, "longest_free": 20, "inset": 0.9}, "canopy": {"spacing": 8, "longest_free": 3.5, "inset": 0.8}}
KERB_ROOM = 0.9
MOST_MOVED = 7
HIDDEN = 1.5
ROUNDING = 0.01


def is_skywalk(building, tags):
    is_raised = tags.get("layer", "0").isdigit() and int(tags.get("layer", "0")) > 0
    return tags.get("man_made") == "bridge" or building["kind"] in KINDS or (is_raised and building["kind"] == "yes" and not building["name"])


def without_hidden_walks(lines, skywalks):
    return [line for line in lines if not (line["bridge"] and any(all(is_within(tuple(point), ring, slack=HIDDEN) for point in line["points"]) for ring in skywalks))]


def pillars_of(ring, lines, kind="skywalk"):
    if kind not in LAYOUTS:
        return []
    layout = LAYOUTS[kind]
    roads = [line for line in lines if line["kind"] in ROADS and not line["bridge"] and not line["tunnel"]]
    roads = [road for road in roads if passes_by(road, ring)]
    return [spot for a, b in walls_of(ring) if math.dist(a, b) >= layout["longest_free"] for spot in along_wall((a, b), ring, roads, layout)]


def passes_by(road, ring):
    reach = road["width"] / 2 + KERB_ROOM + ROUNDING
    return all(min(p[axis] for p in road["points"]) - reach < max(r[axis] for r in ring) and max(p[axis] for p in road["points"]) + reach > min(r[axis] for r in ring) for axis in (0, 1))


def along_wall(wall, ring, roads, layout):
    a, b = wall
    length = math.dist(a, b)
    count = max(1, round(length / layout["spacing"]))
    along, inward = ((b[0] - a[0]) / length, (b[1] - a[1]) / length), ((a[1] - b[1]) / length, (b[0] - a[0]) / length)
    place = lambda run: (round(a[0] + along[0] * run + inward[0] * layout["inset"], 2), round(a[1] + along[1] * run + inward[1] * layout["inset"], 2))
    spots = []
    for pillar in range(count):
        middle = (pillar + 0.5) * length / count
        tries = [place(middle + side * step) for step in range(MOST_MOVED + 1) for side in ((1, -1) if step else (1,)) if 0 < middle + side * step < length]
        spots += [spot for spot in tries if is_within(spot, ring, slack=0) and not is_on_road(spot, roads)][:1]
    return spots


def is_on_road(spot, roads):
    return any(math.dist(spot, nearest_on(spot, tuple(a), tuple(b))) < road["width"] / 2 + KERB_ROOM for road in roads for a, b in zip(road["points"], road["points"][1:]))
