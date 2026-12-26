def parted_by_gone(footprints, school):
    torn_down = {row["id"] for row in school.get("goneBuildings", [])}
    unknown = torn_down - {identity for identity, _, _ in footprints}
    if unknown:
        raise ValueError(f'goneBuildings: {", ".join(map(str, sorted(unknown)))} is not on the public map, take the entry out')
    return [row for row in footprints if row[0] not in torn_down], [row for row in footprints if row[0] in torn_down]
