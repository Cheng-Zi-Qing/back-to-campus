from collections import Counter

USUAL_CROSSING = "lines"
KNOWN_CROSSINGS = {"zebra": "zebra", "ladder": "zebra", "lines": "lines"}
BIKE_LANE_WIDTH = 1.5


def count(tags, name):
    value = tags.get(name, "")
    return int(value) if value.isdigit() else None


def backward_lanes(tags):
    lanes, forward, backward = (count(tags, name) for name in ("lanes", "lanes:forward", "lanes:backward"))
    if lanes is None or (forward is None and backward is None) or tags.get("oneway") in ("yes", "-1") or tags.get("lanes:both_ways", "0") != "0":
        return None
    against = lanes - forward if backward is None else backward
    along = lanes - against if forward is None else forward
    return against if along > 0 and against > 0 and along + against == lanes else None


def bike_lanes(tags):
    on_both = [tags.get("cycleway"), tags.get("cycleway:both")]
    if "lane" in on_both:
        return ["right"] if tags.get("oneway") == "yes" else ["left", "right"]
    return [side for side in ("left", "right") if tags.get(f"cycleway:{side}") == "lane"]


def crossing_marks(tags):
    if "crossing" not in (tags.get("footway"), tags.get("path"), tags.get("cycleway")):
        return None
    painted = tags.get("crossing:markings")
    if painted in ("no", "surface") or (painted is None and tags.get("crossing") in ("unmarked", None)):
        return "none"
    return KNOWN_CROSSINGS.get(painted, "unknown")


def with_usual_crossings(lines):
    known = Counter(line["crossing"] for line in lines if line["crossing"] in KNOWN_CROSSINGS.values())
    usual = known.most_common(1)[0][0] if known else USUAL_CROSSING
    return [{**line, "crossing": usual} if line["crossing"] == "unknown" else line for line in lines]
