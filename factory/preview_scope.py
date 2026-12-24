import html
import json
import math
import sys
from pathlib import Path

from geo import LocalFrame, join_segments

ROAD_KINDS = ("primary", "secondary", "tertiary", "residential", "unclassified")
CAMPUS_KINDS = ("university", "dormitory", "college", "stadium", "grandstand")
STYLE = """
:root{color-scheme:light}body{margin:0;font:15px/1.6 "PingFang SC",sans-serif;background:#f4f1ea;color:#2c2a26;display:grid;grid-template-columns:minmax(0,1fr) 320px}
svg{width:100%;height:100vh;background:#eae5d9}aside{padding:28px 24px;height:100vh;overflow:auto;box-sizing:border-box;background:#fff}
h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:24px 0 6px}ul{margin:0;padding-left:18px}p{margin:0}small{color:#77716a}
.b{fill:#cfc8b9}.c{fill:#d99a1c}.w{fill:#8db9d4}.r{fill:none;stroke:#fff;stroke-width:8}.a{fill:none;stroke:#b3261e;stroke-width:9;stroke-dasharray:34 18}
.pin{fill:#b3261e;stroke:#fff;stroke-width:5}.wish{fill:#1d4e89;stroke:#fff;stroke-width:5}text{font-size:40px;font-weight:600;paint-order:stroke;stroke:#fff;stroke-width:9px}
.key i{display:inline-block;width:13px;height:13px;margin-right:7px;border-radius:3px;vertical-align:-1px}
@media(max-width:820px){body{display:block}svg{height:70vh}aside{height:auto}}
"""


def path(points, closed):
    return "M" + "L".join(f"{x:.0f} {z:.0f}" for x, z in points) + ("Z" if closed else "")


def center(points):
    xs, zs = [x for x, _ in points], [z for _, z in points]
    return (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2


def main(school_id):
    root = Path(__file__).resolve().parent.parent
    folder = root / "schools" / school_id
    school, scope = (json.loads((folder / name).read_text()) for name in ("school.json", "scope.json"))
    places = json.loads((folder / "places.json").read_text())["places"]
    frame, area = LocalFrame(school["center"]), scope["areaMeters"]
    elements = json.loads((root / "data/raw" / school_id / "osm.json").read_text())["elements"]
    shapes = {"w": [], "r": [], "b": [], "c": []}
    outlines = {}
    for element in elements:
        tags = element.get("tags", {})
        parts = [element["geometry"]] if element.get("geometry") else [m["geometry"] for m in element.get("members", []) if m.get("geometry") and m.get("role") == "outer"]
        parts = [[frame.local(p["lon"], p["lat"]) for p in part if p] for part in parts]
        for points in join_segments(parts) if element["type"] == "relation" else parts:
            outlines.setdefault(element["id"], points)
            is_campus = tags.get("building") in CAMPUS_KINDS or school["scope"]["operator"] in tags.get("operator", "") or tags.get("name") in scope["included"]
            if tags.get("natural") == "water" and math.dist(points[0], points[-1]) < 1:
                shapes["w"].append(path(points, True))
            elif "building" in tags:
                shapes["c" if is_campus else "b"].append(path(points, True))
            elif tags.get("highway") in ROAD_KINDS:
                shapes["r"].append(path(points, False))
    pins, taken = [], []
    for place in sorted(places, key=lambda p: p["detail"] != "crafted"):
        x, z = center(outlines[place["osm"]["id"]]) if "osm" in place else (place["spot"]["x"], place["spot"]["z"])
        kind = "pin" if place["detail"] == "crafted" else "wish"
        length = len(place["name"]) * 22
        spots = [(x + 26, z + 14 + shift) for shift in (0, 42, -42, 84, -84)] + [(x - 26 - length, z + 14 + shift) for shift in (0, 42, -42, 84, -84)]
        label = next((s for s in spots if all(s[0] + length < left or right < s[0] or abs(s[1] - row) > 40 for left, right, row in taken)), spots[0])
        taken.append((label[0], label[0] + length, label[1]))
        pins.append(f'<line x1="{x:.0f}" y1="{z:.0f}" x2="{label[0] + (length if label[0] < x else 0):.0f}" y2="{label[1] - 14:.0f}" stroke="#77716a" stroke-width="4"/>'
                    f'<circle class="{kind}" cx="{x:.0f}" cy="{z:.0f}" r="15"/><text x="{label[0]:.0f}" y="{label[1]:.0f}">{html.escape(place["name"])}</text>')
    drawn = "".join(f'<path class="{kind}" d="{"".join(shapes[kind])}"/>' for kind in "wrbc")
    width, depth = area["east"] - area["west"], area["south"] - area["north"]
    left_out = "".join(f'<li>{html.escape(s["name"])}<br><small>离校园 {s["gapMeters"]} 米</small></li>' for s in scope["excluded"])
    page = f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{school["name"]} · 地图范围</title><style>{STYLE}</style>
<svg viewBox="{area["west"] - 60} {area["north"] - 60} {width + 120} {depth + 120}" role="img" aria-label="校园范围图">{drawn}<rect class="a" x="{area["west"]}" y="{area["north"]}" width="{width}" height="{depth}"/>{"".join(pins)}</svg>
<aside><h1>{school["name"]}</h1><p>东西 {width / 1000:.2f} 公里，南北 {depth / 1000:.2f} 公里<br>收进 {len(scope["included"])} 处校舍</p>
<h2>图例</h2><p class="key"><i style="background:#d99a1c"></i>学校的楼<br><i style="background:#cfc8b9"></i>其他建筑<br><i style="background:#b3261e"></i>精做的地标<br><i style="background:#1d4e89"></i>其他地标<br><i style="border:2px dashed #b3261e;width:9px;height:9px"></i>地图边界</p>
<h2>太远，没收进来</h2><ul>{left_out}</ul></aside></html>"""
    target = root / "data/preview" / f"{school_id}-scope.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(page)
    print(target)


main(sys.argv[1])
