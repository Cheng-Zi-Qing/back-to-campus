import json
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SIDES = {"东面": (1, 0), "南面": (0, 1), "西面": (-1, 0), "北面": (0, -1)}
OUTSIDE = 1.5
STOREY = 3.6
EMPTY_ROWS = 3
STREET_DISTANCE = 14
VIEWS_PER_SIDE = (0.2, 0.5, 0.8)
COMPASS_TOWARDS = {"东面": 270, "南面": 0, "西面": 90, "北面": 180}
METERS_PER_DEGREE = 111_195
WALKED = {"footway", "path", "steps", "pedestrian"}
AT_WALL = 1.5
Ring = list[list[float]]


def wall_of(ring: Ring, facing: tuple[int, int]) -> dict[str, float]:
    axis = 0 if facing[0] else 1
    values = [point[axis] for point in ring]
    along = [point[1 - axis] for point in ring]
    edge = max(values) if sum(facing) > 0 else min(values)
    return {"edge": edge, "from": min(along), "to": max(along), "length": max(along) - min(along)}


def ground_beside(heights: Any, area: dict[str, float], ring: Ring, facing: tuple[int, int]) -> tuple[float, float]:
    wall = wall_of(ring, facing)
    out = wall["edge"] + OUTSIDE * sum(facing)
    steps = np.linspace(wall["from"], wall["to"], 9)
    spots = [(out, step) if facing[0] else (step, out) for step in steps]
    levels = [float(heights[int(z - area["north"]), int(x - area["west"])]) / 100 for x, z in spots]
    return levels[0], levels[-1]


def street_views(center: dict[str, float], ring: Ring) -> str:
    lines = []
    for name, facing in SIDES.items():
        wall = wall_of(ring, facing)
        out = wall["edge"] + STREET_DISTANCE * sum(facing)
        links = []
        for share in VIEWS_PER_SIDE:
            step = wall["from"] + share * wall["length"]
            x, z = (out, step) if facing[0] else (step, out)
            latitude = center["latitude"] - z / METERS_PER_DEGREE
            longitude = center["longitude"] + x / (METERS_PER_DEGREE * math.cos(math.radians(center["latitude"])))
            links.append(f"<https://www.google.com/maps/@?api=1&map_action=pano&viewpoint={latitude:.6f},{longitude:.6f}&heading={COMPASS_TOWARDS[name]}&pitch=8>")
        lines.append(f"- {name}：{' '.join(links)}")
    return "\n".join(lines)


def side_section(name: str, length: float, levels: tuple[float, float], top: float) -> str:
    ends = ("北端", "南端") if name in ("东面", "西面") else ("西端", "东端")
    storeys = [max(0, round((top - level) / STOREY)) for level in levels]
    measured = f"实测：长 {length:.1f} 米；{ends[0]}地面 {levels[0]:.1f}，{ends[1]}地面 {levels[1]:.1f}，两端相差 {abs(levels[0] - levels[1]):.1f} 米；露出约 {storeys[0]} 层和 {storeys[1]} 层"
    rows = "\n".join("|  |  | 没做 |  |" for _ in range(EMPTY_ROWS))
    return f"## {name}\n\n{measured}\n\n| 部件（从上到下） | 依据 | 状态 | 还差什么 |\n|---|---|---|---|\n{rows}\n"


def checklist(building: dict[str, Any], heights: Any, area: dict[str, float], views: str = "", ways: str = "") -> str:
    ring, top = building["ring"], building["roof"]
    tiers = "\n".join(f"- {tier['base']:.1f} 到 {tier['top']:.1f} 米" for tier in building["tiers"]) or "- 只有一段"
    sides = "\n".join(side_section(name, wall_of(ring, facing)["length"], ground_beside(heights, area, ring, facing), top) for name, facing in SIDES.items())
    return (
        f"# {building['name']}：照片对照清单\n\n流程见 `docs/BUILDING.md`。没填完不写模型。\n\n"
        "照片（每一面至少一张，写明年份、作者、许可）：\n- 东面：\n- 南面：\n- 西面：\n- 北面：\n\n"
        f"谷歌街景（请使用者打开看、截图；只用来对照和量尺寸，不下载，不放进游戏）：\n{views}\n\n"
        f"地址：{building['address'] or '未知'}；建成年份：{building['year'] or '未知'}；屋顶 {top:.1f} 米\n\n"
        f"激光测到的分段（看不出悬空和门洞）：\n- 底段到 {building['eaves']:.1f} 米\n{tiers}\n\n公开地图上进这栋楼的地方（每一处都要在下面的清单里有一行）：\n{ways}\n\n{sides}"
    )


def distance_to_ring(ring: Ring, x: float, z: float) -> float:
    def to_edge(start: list[float], end: list[float]) -> float:
        along = (end[0] - start[0], end[1] - start[1])
        share = ((x - start[0]) * along[0] + (z - start[1]) * along[1]) / (along[0] ** 2 + along[1] ** 2 or 1)
        kept = min(1.0, max(0.0, share))
        return math.hypot(x - start[0] - along[0] * kept, z - start[1] - along[1] * kept)

    return min(to_edge(start, end) for start, end in zip(ring, ring[1:] + ring[:1], strict=True))


def ways_in(summary: dict[str, Any], ring: Ring) -> str:
    ends = [(line["kind"], *point) for line in summary["lines"] for point in (line["points"][0], line["points"][-1])]
    found = [
        *(("车道通到墙：要有车库门或真的门洞", x, z) for kind, x, z in ends if kind == "service"),
        *(("步道通到墙：要有门", x, z) for kind, x, z in ends if kind in WALKED),
        *(("地图标的入口", entrance["x"], entrance["z"]) for entrance in summary["entrances"]),
    ]
    rows = dict.fromkeys(f"- {what} ({x:.1f}, {z:.1f})" for what, x, z in found if distance_to_ring(ring, x, z) < AT_WALL)
    return "\n".join(rows) or "- 地图上没有，要从照片里找"


def remembered_note(file: Path, place_id: str) -> str:
    memories = json.loads(file.read_text())["places"] if file.exists() else []
    return next((item["note"] for item in memories if item["id"] == place_id and item.get("note")), "还没有")


def main(school_id: str, place_id: str) -> None:
    school, package = ROOT / "schools" / school_id, ROOT / "public/schools" / school_id
    target = school / "references" / f"{place_id}.md"
    if target.exists():
        raise SystemExit(f"清单已经有了，不覆盖：{target}")
    places = json.loads((school / "places.json").read_text())["places"]
    place = next((item for item in places if item["id"] == place_id and "osm" in item), None)
    if place is None:
        raise SystemExit(f"{school_id} 的地标里没有这栋楼：{place_id}，先加进 places.json")
    summary = json.loads((package / "map.json").read_text())
    building = next(item for item in summary["buildings"] if item["id"] == place["osm"]["id"])
    area = summary["areaMeters"]
    heights = np.fromfile(package / "terrain.i16", "<i2").reshape(-1, round(area["east"] - area["west"]))
    center = json.loads((school / "school.json").read_text())["center"]
    target.parent.mkdir(exist_ok=True)
    target.write_text(checklist(building, heights, area, street_views(center, building["ring"]), ways_in(summary, building["ring"])))
    remembered = remembered_note(ROOT / "private/schools" / school_id / "memories.json", place_id)
    sys.stdout.write(f"清单：{target}\n个人记忆（只在本机，不要写进清单）：{remembered}。还要问：平时走哪个门、里面是什么、窗外看到什么\n")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("用法：pnpm building <学校> <地标编号>")
    main(sys.argv[1], sys.argv[2])
