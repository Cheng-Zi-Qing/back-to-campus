def with_outlines_one_way(school):
    turned = [name for name, ring in school.get("outlines", {}).items() if not name.isdigit() and signed_area(ring) < 0]
    if turned:
        raise ValueError(f"outlines: {', '.join(turned)} run against the other buildings, so their doors would face inward: turn the list of corners round, north-west, north-east, south-east, south-west")
    return school


def signed_area(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) / 2
