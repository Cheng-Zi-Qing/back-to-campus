"""What each square meter of hard ground is: read from the finished map package, so that the check and the build speak of the same thing."""
import json
import sys
from pathlib import Path

import numpy as np
from ground_plan import STREET_KINDS, WALK_KINDS, Canvas, line_field, ring_field
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
PER_METER = 2
HARD, OFF_ROAD, ON_SHORE, EDGE = 136, 120, 128, 128
YARD_ASPHALT, YARD_CONCRETE = 0, 255
PLAIN_BELOW, PLAIN_FROM = 24, 230
WALK_RIM, SIDEWALK_REACH = 1.5, 5.0
SMALLEST_PIECE = 25
RIM_CELLS = 2
LEAST_WALK_BESIDE, MOST_ROAD_BESIDE, MOST_GRASS_BESIDE = 0.1, 0.02, 0.3
MOST_STRAY_SLABS, MOST_SCRAPS = 0.05, 100
SPOTS, SPOT_MARGIN = 400, 3
SHOWN = 12
KINDS = ("road", "walk", "yard")


def is_closed(line):
    return len(line["points"]) > 3 and line["points"][0] == line["points"][-1]


def slab_grounds(canvas, lines, plazas):
    """Where slabs belong: walks and a rim beside them, plazas, and the sidewalk along a street that nobody mapped."""
    walks = [line for line in lines if line["kind"] in WALK_KINDS]
    squares = [line["points"] for line in walks if line["kind"] == "pedestrian" and is_closed(line)]
    streets = line_field(canvas, [line for line in lines if line["kind"] in STREET_KINDS]) > 0
    beside = (line_field(canvas, walks) > -WALK_RIM) | (ring_field(canvas, [*squares, *plazas]) > 0)
    return beside | (ndimage.distance_transform_edt(~streets) <= SIDEWALK_REACH * PER_METER) if streets.any() else beside


def borders_of(pieces, count, neighbors):
    """For every piece, the share of its rim that touches each neighbor."""
    rim, nearest = ndimage.distance_transform_edt(pieces == 0, return_indices=True)
    beside = (rim > 0) & (rim <= RIM_CELLS)
    owner = pieces[tuple(nearest)][beside]
    around = np.maximum(np.bincount(owner, minlength=count + 1), 1)
    return {name: np.bincount(owner, weights=layer[beside], minlength=count + 1) / around for name, layer in neighbors.items()}


def reached_on_foot(rest, layers):
    """Hard ground between halls and walks that no road touches belongs to the walk: the strip along a front, a court, a small square."""
    pieces, count = ndimage.label(rest)
    share = borders_of(pieces, count, {name: layers[name] for name in ("slabs", "road", "grass")})
    is_foot = (share["slabs"] >= LEAST_WALK_BESIDE) & (share["road"] <= MOST_ROAD_BESIDE) & (share["grass"] <= MOST_GRASS_BESIDE)
    is_foot[0] = False
    return is_foot[pieces]


def read_kinds(cover, surfaces, standing):
    is_shore = (surfaces[..., 1:] > ON_SHORE).any(axis=2)
    paved = (cover[..., 0] > HARD) & (cover[..., 1] < OFF_ROAD) & ~standing & ~is_shore
    is_plain = (surfaces[..., 0] < PLAIN_BELOW) | (surfaces[..., 0] >= PLAIN_FROM)
    return {"road": (cover[..., 1] > HARD) & ~standing, "slabs": paved & ~is_plain, "yard": paved & is_plain, "hard": (cover > EDGE).any(axis=2) | standing | is_shore}


def lone_scraps(hard, smallest=SMALLEST_PIECE):
    pieces, count = ndimage.label(hard)
    sizes = np.bincount(pieces.ravel(), minlength=count + 1)
    small = np.flatnonzero((sizes < smallest * PER_METER**2) & (np.arange(count + 1) > 0))
    corners = [window for index, window in enumerate(ndimage.find_objects(pieces), 1) if sizes[index] < smallest * PER_METER**2]
    return [(int(sizes[label]) / PER_METER**2, window[0].start, window[1].start) for label, window in zip(small, corners)]


def ground_faults(stray_share, scraps):
    return [text for is_wrong, text in (
        (stray_share > MOST_STRAY_SLABS, f"{stray_share:.0%} of the slabs lie where no walk, plaza or street sidewalk is, at most {MOST_STRAY_SLABS:.0%}: that ground is a yard, a drive or a guess"),
        (scraps > MOST_SCRAPS, f"{scraps} scraps of paving under {SMALLEST_PIECE} m2 stand alone in the grass, at most {MOST_SCRAPS}"),
    ) if is_wrong]


def worst_places(canvas, stray, cell=80):
    rows, columns = (size // (cell * PER_METER) for size in stray.shape)
    blocks = stray[: rows * cell * PER_METER, : columns * cell * PER_METER].reshape(rows, cell * PER_METER, columns, cell * PER_METER).sum(axis=(1, 3)) / PER_METER**2
    best = np.argsort(blocks.ravel())[::-1][:SHOWN]
    return [(int(blocks.ravel()[at]), int(canvas.west + (at % columns + 0.5) * cell), int(canvas.north + (at // columns + 0.5) * cell)) for at in best if blocks.ravel()[at] > 0]


def spots_of(canvas, kinds, middle):
    random = np.random.default_rng(1)
    around = np.zeros(canvas.shape, bool)
    around[canvas.around([[middle[0] - 900, middle[1] - 900], [middle[0] + 900, middle[1] + 900]], 0)] = True
    found = {}
    for name in KINDS:
        rows, columns = np.nonzero(ndimage.binary_erosion(kinds[name] & around, iterations=SPOT_MARGIN))
        chosen = random.choice(len(rows), min(SPOTS, len(rows)), replace=False) if len(rows) else []
        found[name] = [dict(zip(("x", "z"), canvas.position(int(rows[at]), int(columns[at])))) for at in chosen]
    return found


def main(school_id, spots_file):
    Image.MAX_IMAGE_PIXELS = None
    folder = ROOT / "public/schools" / school_id
    school_map, school = json.loads((folder / "map.json").read_text()), json.loads((ROOT / "schools" / school_id / "school.json").read_text())
    area = school_map["areaMeters"]
    canvas = Canvas(area["west"], area["north"], area["east"] - area["west"], area["south"] - area["north"])
    cover, surfaces = (np.asarray(Image.open(folder / name).convert("RGB")) for name in ("ground.png", "roads.png"))
    halls = Image.new("L", canvas.shape[::-1])
    for building in school_map["buildings"]:
        ImageDraw.Draw(halls).polygon([((x - canvas.west) * PER_METER, (z - canvas.north) * PER_METER) for x, z in building["ring"]], fill=1)
    kinds = read_kinds(cover, surfaces, np.asarray(halls) > 0)
    belongs = slab_grounds(canvas, school_map["lines"], [area["ring"] for area in school.get("pavedAreas", [])])
    rest = (kinds["slabs"] | kinds["yard"]) & ~belongs
    belongs |= reached_on_foot(rest, {"slabs": kinds["slabs"] & belongs, "road": kinds["road"], "grass": ~kinds["hard"]})
    stray, scraps = kinds["slabs"] & ~belongs, lone_scraps(kinds["hard"])
    share = stray.sum() / max(1, kinds["slabs"].sum())
    square = {name: int(kinds[name].sum() / PER_METER**2) for name in ("road", "slabs", "yard")}
    print(f"road {square['road']} m2, slabs {square['slabs']} m2, plain yards and drives {square['yard']} m2")
    print(f"slabs where nothing calls for them: {share:.0%}, scraps of paving alone in the grass: {len(scraps)}")
    for size, x, z in worst_places(canvas, stray):
        print(f"  {size} m2 of slabs around {x},{z}")
    faults = ground_faults(share, len(scraps))
    for fault in faults:
        print(f"  FAULT {fault}")
    Path(spots_file).write_text(json.dumps(spots_of(canvas, {**kinds, "walk": kinds["slabs"] & belongs}, (0, 0))))
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
