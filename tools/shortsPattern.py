import math

CUT = {
    "waist_front": 0.215, "waist_back": 0.225, "hip_front": 0.262, "hip_back": 0.278, "hip_at": 0.08, "crotch": 0.17, "inseam": 0.26,
    "point_front": 0.035, "point_back": 0.075, "curve_front": 0.055, "curve_back": 0.08, "back_higher": 0.025, "back_leans": 0.025, "hem_front": 0.312, "hem_back": 0.323, "splay": 0.02,
}
STRIPE = 0.03
WOVEN = 0.0125
TURNED_UP_ROWS = 2
CURVE_STEPS = 60
FRONT, BACK = "front", "back"


def walked(line, count):
    far = [0.0]
    for one, other in zip(line, line[1:]):
        far.append(far[-1] + math.dist(one, other))
    way, at = [], 0
    for step in range(count + 1):
        wanted = far[-1] * step / count
        while at < len(line) - 2 and far[at + 1] < wanted:
            at += 1
        share = (wanted - far[at]) / (far[at + 1] - far[at])
        way.append(tuple(a + (b - a) * share for a, b in zip(line[at], line[at + 1])))
    return way


def middle_seam(panel):
    wide, high = CUT[f"point_{panel}"], CUT[f"curve_{panel}"]
    top = (-CUT["back_leans"], -CUT["back_higher"]) if panel == BACK else (0.0, 0.0)
    turns = [math.pi / 2 * step / CURVE_STEPS for step in range(CURVE_STEPS + 1)]
    return [top] + [(wide * (1 - math.cos(turn)), CUT["crotch"] - high + high * math.sin(turn)) for turn in turns]


def side_seam(panel, down):
    hip, waist = CUT[f"hip_{panel}"], CUT[f"waist_{panel}"]
    top = middle_seam(panel)[0][0] - waist
    share = min(1, down / CUT["hip_at"])
    return (top + (-hip - top) * math.sin(share * math.pi / 2), down)


def rows_of(panel):
    above, below = round(CUT["crotch"] / WOVEN), round(CUT["inseam"] / WOVEN)
    point = (CUT[f"point_{panel}"], CUT["crotch"])
    hem = (CUT[f"hem_{panel}"] - CUT[f"hip_{panel}"] - CUT["splay"], CUT["crotch"] + CUT["inseam"])
    inner = walked(middle_seam(panel), above) + walked([point, hem], below)[1:]
    outer = [side_seam(panel, CUT["crotch"] * row / above) for row in range(above + 1)]
    outer += [(-CUT[f"hip_{panel}"] - CUT["splay"] * row / below, CUT["crotch"] + CUT["inseam"] * row / below) for row in range(1, below + 1)]
    return outer, inner, above


def panel_of(panel):
    outer, inner, above = rows_of(panel)
    striped = round(STRIPE / WOVEN)
    rest = round((CUT[f"hip_{panel}"] - STRIPE) / WOVEN)
    rows = []
    for left, right in zip(outer, inner):
        long = math.dist(left, right)
        shares = [STRIPE / long * step / striped for step in range(striped)] + [STRIPE / long + (1 - STRIPE / long) * step / rest for step in range(rest + 1)]
        rows.append([(share, tuple(a + (b - a) * share for a, b in zip(left, right))) for share in shares])
    return rows, above, striped


def cut_shorts():
    points, faces, lengths, slots = [], [], {}, {}

    def slot(key, point):
        if key not in slots:
            slots[key] = len(points)
            points.append(point)
        return slots[key]

    for sign in (1, -1):
        for panel in (FRONT, BACK):
            rows, above, striped = panel_of(panel)
            names, last = [], len(rows) - 1
            for row, line in enumerate(rows):
                own = []
                for column, (share, place) in enumerate(line):
                    end = column == len(line) - 1
                    if column == 0:
                        key = ("side", sign, row)
                    elif end and row == above:
                        key = ("crotch",)
                    elif end:
                        key = ("middle", panel, row) if row < above else ("inseam", sign, row)
                    else:
                        key = (sign, panel, row, column)
                    seam = "middle" if end and row <= above else ""
                    own.append(slot(key, {"side": sign, "panel": panel, "share": share, "down": place[1], "row": row, "last": last, "seam": seam}))
                names.append(own)
            for row in range(last):
                for column in range(len(rows[0]) - 1):
                    corners = [(row, column), (row + 1, column), (row + 1, column + 1), (row, column + 1)]
                    for three in ((0, 1, 2), (0, 2, 3)) if (row + column) % 2 else ((0, 1, 3), (1, 2, 3)):
                        face = [corners[one] for one in three]
                        turned = face if (sign > 0) != (panel == FRONT) else face[::-1]
                        faces.append((tuple(names[r][c] for r, c in turned), "side" if column < striped else "own"))
                        for (r, c), (s, d) in zip(face, face[1:] + face[:1]):
                            lengths.setdefault(tuple(sorted((names[r][c], names[s][d]))), []).append(math.dist(rows[r][c][1], rows[s][d][1]))
    return {"points": points, "faces": faces, "lengths": {edge: sum(own) / len(own) for edge, own in lengths.items()}}


def is_turned_up(point):
    return point["row"] > point["last"] - TURNED_UP_ROWS
