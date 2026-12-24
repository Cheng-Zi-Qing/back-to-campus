import numpy as np
from scipy import ndimage

SAND_REACHES_WATER = 10
SAND_UNDER_WATER = 14
ROCK_REACH = 17
ROCK_IN_WATER = 2
ROCK_TO_WATER = 10
BEACH_REACH = 25
BEACH_FALL = 0.07
BEACH_BLEND = 7
DRY_RISE = 0.04
DRY_SAND = 0.4
SMALLEST_ROCKS = 160
GAPS = 3.5
SHORELINE_BLUR = 2.2
BANK_WIDTH = 2.4
BED_FALL = 0.35
DEEPEST_BED = 2.9
LOWEST_BANK = 0.3
ROUGH_WINDOW = 2.5
ROUGH = 15
STONES = {"boulders": {"spacing": 1.25, "sizes": (0.55, 1.25)}, "rubble": {"spacing": 0.62, "sizes": (0.22, 0.5)}}
RUBBLE_LIGHT = 118
RUBBLE_GREEN = 7.5
RUBBLE_SLOPE = 0.15
SMALLEST_RUBBLE = 100
RUBBLE_FRINGE = 4
STEEPEST_COVER = 4
ROCK_SEED = 1851


def near(mask, meters, per_meter):
    if not mask.any():
        return np.zeros(mask.shape, bool)
    return ndimage.distance_transform_edt(~mask) <= meters * per_meter


def sand_mask(beaches, water, solid, per_meter):
    between = near(beaches, SAND_REACHES_WATER, per_meter) & near(water, SAND_REACHES_WATER / 2, per_meter)
    under_water = water & near(beaches, SAND_UNDER_WATER, per_meter)
    return (beaches | between | under_water) & ~solid


def rounded_banks(ground, water, level):
    if not water.any() or water.all():
        return ground
    offshore, ashore = ndimage.distance_transform_edt(water), ndimage.distance_transform_edt(~water)
    outward = ndimage.gaussian_filter(offshore - ashore, SHORELINE_BLUR)
    nearest = ndimage.distance_transform_edt(water, return_distances=False, return_indices=True)
    land = np.maximum(ground[tuple(nearest)], level + LOWEST_BANK)
    climb = np.clip(-outward / BANK_WIDTH, 0, 1)
    bank = level + (land - level) * climb * (2 - climb)
    bed = level - np.minimum(np.maximum(outward, 0) * BED_FALL, DEEPEST_BED)
    beside = ~water & (outward <= -BANK_WIDTH)
    return np.where(beside, ground, np.where(outward > 0, bed, bank))


def sloping_beach(ground, water, beaches, level):
    if not beaches.any():
        return ground
    beside = near(beaches, BEACH_REACH, 1)
    offshore = ndimage.distance_transform_edt(water)
    ashore = ndimage.distance_transform_edt(~water)
    dry = level + np.minimum(ashore * DRY_RISE, DRY_SAND)
    bed = level - offshore * BEACH_FALL
    shelving = np.where(water & beside, np.maximum(ground, bed), np.where(beaches & ~water, np.maximum(ground, dry), ground))
    shoreline = near(beaches, BEACH_BLEND, 1) & near(water, BEACH_BLEND, 1) & near(~water, BEACH_BLEND, 1)
    share = ndimage.gaussian_filter(shoreline.astype("f4"), 1.5)
    return shelving * (1 - share) + ndimage.gaussian_filter(shelving, 2) * share


def roughness(colors, per_meter):
    light = colors.astype("f4").mean(axis=2)
    size = round(ROUGH_WINDOW * per_meter)
    mean = ndimage.uniform_filter(light, size)
    return ndimage.uniform_filter(np.sqrt(np.maximum(0, ndimage.uniform_filter(light**2, size) - mean**2)), size)


def rock_mask(layers, per_meter):
    water, taken = layers["water"], layers["taken"]
    is_rough = roughness(layers["colors"], per_meter) > ROUGH
    shore = near(water, ROCK_REACH, per_meter) & ~water & ~layers["planted"] & ~taken & is_rough
    solid = ndimage.binary_opening(ndimage.binary_closing(shore, iterations=round(GAPS * per_meter)), iterations=round(1.5 * per_meter)) & ~taken & ~water
    pieces, count = ndimage.label(near(solid, 1, per_meter))
    sizes = np.bincount(pieces[solid], minlength=count + 1) / per_meter**2
    large = solid & (sizes >= SMALLEST_ROCKS)[pieces]
    down_to_water = near(large, ROCK_TO_WATER, per_meter) & near(water, ROCK_TO_WATER, per_meter) & ~water
    whole = large | down_to_water
    return (whole | (near(whole, ROCK_IN_WATER, per_meter) & water)) & ~taken


def rubble_mask(layers, per_meter):
    water, taken = layers["water"], layers["taken"] | layers["planted"]
    colors = ndimage.uniform_filter(layers["colors"].astype("f4"), (5, 5, 1))
    greenness = colors[..., 1] - (colors[..., 0] + colors[..., 2]) / 2
    slope = np.hypot(*np.gradient(ndimage.gaussian_filter(layers["ground"], 1.5))).repeat(per_meter, 0).repeat(per_meter, 1)
    bare = near(water, ROCK_REACH, per_meter) & ~water & ~taken & (colors.mean(axis=2) > RUBBLE_LIGHT) & (greenness < RUBBLE_GREEN) & (slope > RUBBLE_SLOPE)
    solid = ndimage.binary_fill_holes(ndimage.binary_opening(ndimage.binary_closing(bare, iterations=3) & ~taken & ~water, iterations=2)) & ~taken
    pieces, count = ndimage.label(solid)
    is_whole = np.bincount(pieces.ravel(), minlength=count + 1) >= SMALLEST_RUBBLE * per_meter**2
    starts_at_water = np.bincount(pieces[near(water, ROCK_IN_WATER, per_meter)], minlength=count + 1) > 0
    is_whole[0] = False
    slopes = (is_whole & starts_at_water)[pieces]
    fringe = near(slopes, RUBBLE_FRINGE, per_meter) & near(water, RUBBLE_FRINGE, per_meter) & ~water & ~layers["taken"]
    whole = slopes | fringe
    return (whole | (near(whole, ROCK_IN_WATER, per_meter) & water)) & ~layers["taken"]


def scatter_rocks(rocks, origin, per_meter, stones="boulders", ground=None):
    first = scatter_layer(rocks, per_meter, stones, seed=ROCK_SEED)
    if ground is not None:
        cover = np.minimum(np.hypot(1, np.hypot(*np.gradient(ground))), STEEPEST_COVER)
        for layer in range(1, STEEPEST_COVER):
            extra = scatter_layer(rocks, per_meter, stones, seed=ROCK_SEED + layer)
            chance = np.random.default_rng(ROCK_SEED - layer).random(len(extra))
            first = np.concatenate([first, extra[cover[extra[:, 1].astype(int), extra[:, 0].astype(int)] - layer > chance]])
    return [[round(float(origin[0] + a), 2), round(float(origin[1] + b), 2), round(float(c), 2)] for a, b, c in first]


def scatter_layer(rocks, per_meter, stones, seed):
    random, spacing = np.random.default_rng(seed), STONES[stones]["spacing"]
    rows, columns = (np.arange(0, size / per_meter, spacing) for size in rocks.shape)
    z, x = (axis.ravel() + random.uniform(-0.4, 0.4, axis.size) * spacing for axis in np.meshgrid(rows, columns, indexing="ij"))
    row, column = np.floor(z * per_meter).astype(int), np.floor(x * per_meter).astype(int)
    fits = (row >= 0) & (column >= 0) & (row < rocks.shape[0]) & (column < rocks.shape[1])
    keep = np.flatnonzero(fits)[rocks[row[fits], column[fits]]]
    size = random.uniform(*STONES[stones]["sizes"], len(keep))
    return np.c_[x[keep], z[keep], size]
