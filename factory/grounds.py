NAMED_GROUNDS = ("park", "stadium", "garden")
FEWEST_CORNERS = 3


def named_grounds(features, written):
    mapped = [{"name": tags["name"], "ring": [[round(x, 1), round(z, 1)] for x, z in ring[:-1]]} for _, tags, ring in features if tags.get("leisure") in NAMED_GROUNDS and "name" in tags and len(ring) > FEWEST_CORNERS]
    return [{"name": ground["name"], "ring": ground["ring"]} for ground in written] + mapped
