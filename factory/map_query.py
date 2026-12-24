OSM_KEYS = ("building", "highway", "railway", "waterway", "natural", "landuse", "leisure", "amenity", "barrier", "water")


def map_query(bounds, date=None):
    box = f"({bounds['south']},{bounds['west']},{bounds['north']},{bounds['east']})"
    parts = "".join(f'way["{key}"]{box};relation["{key}"]{box};' for key in OSM_KEYS)
    snapshot = f'[date:"{date}"]' if date else ""
    return f'[out:json][timeout:170]{snapshot};({parts}node["natural"="tree"]{box};node["entrance"]{box};);out geom;'
