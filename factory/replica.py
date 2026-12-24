import hashlib
import json
import os
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
from html import escape
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

import photo_pose
import photo_stones
from photo_check import PHOTO_ASPECT, crop_box, local_shifts, median_tone, shift_between

ROOT = Path(__file__).resolve().parent.parent
FACTORY = ROOT / "factory"
RAW = ROOT / "data" / "raw"
SAMPLES = ROOT / "public" / "samples"
PHOTO_ADDRESS = "https://commons.wikimedia.org/wiki/Special:FilePath/"
AGENT = {"User-Agent": "campus-map-fetch/1.0"}
BLENDER = os.environ.get("BLENDER", "/Applications/Blender.app/Contents/MacOS/Blender")
BUILD_SECONDS = 300
CAPTURE_SECONDS = 90
LARGEST_POSE_ERROR = 2.0
LARGEST_SHIFT_METERS = 0.05
LARGEST_TONE_GAP = 12
PANEL_ASPECT = 1.15
SHOT_HEIGHT = 1000
MATCH_SCALE = 2
PLACES = ("左上", "中上", "右上", "左中", "正中", "右中", "左下", "中下", "右下")


class ReplicaStopped(Exception):
    pass


def fingerprint(sources: list[Path]) -> str:
    digest = hashlib.sha256()
    for source in sorted(sources):
        digest.update(source.name.encode())
        digest.update(hashlib.sha256(source.read_bytes()).digest())
    return digest.hexdigest()


def read_ledger(ledger: Path) -> dict[str, str]:
    return json.loads(ledger.read_text()) if ledger.exists() else {}


def needs_work(ledger: Path, step: str, mark: str, outputs: list[Path]) -> bool:
    return read_ledger(ledger).get(step) != mark or not all(output.exists() for output in outputs)


def record_work(ledger: Path, step: str, mark: str) -> None:
    ledger.write_text(json.dumps({**read_ledger(ledger), step: mark}, indent=1) + "\n")


def missing_evidence(parts: dict[str, Any], measures: dict[str, Any]) -> list[str]:
    problems = []
    for name, part in parts.items():
        absent = [key for key in part.get("measures", []) if key not in measures]
        if absent:
            problems.append(f"{name}：缺少实测点 {'、'.join(absent)}")
        elif not part.get("measures") and not part.get("assumed"):
            problems.append(f"{name}：没有实测点，也没写推测理由")
    return problems


def say(text: str) -> None:
    sys.stdout.write(text + "\n")
    sys.stdout.flush()


def fetch_photo(photo: dict[str, str]) -> Path:
    target = RAW / "photos" / photo["file"]
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(PHOTO_ADDRESS + urllib.parse.quote(photo["file"]), headers=AGENT)
        with urllib.request.urlopen(request, timeout=60) as response:
            target.write_bytes(response.read())
    if hashlib.sha256(target.read_bytes()).hexdigest() != photo["sha256"]:
        raise ReplicaStopped(f"照片和记录的不是同一张：{target}")
    return target


def solve(source: Path) -> dict[str, Any]:
    reference = photo_pose.solve_reference(json.loads(source.read_text()))
    error = reference["solved"]["errorPixels"]
    if error > LARGEST_POSE_ERROR:
        raise ReplicaStopped(f"机位误差 {error} 像素，超过 {LARGEST_POSE_ERROR}，请重新取控制点")
    problems = missing_evidence(reference["parts"], reference["measure"])
    if problems:
        raise ReplicaStopped("这些部件还没有依据，先量再做：\n  " + "\n  ".join(problems))
    source.write_text(json.dumps(reference, ensure_ascii=False, indent=2) + "\n")
    return reference


def cut_photo(photo: Path, views: list[Any]) -> None:
    folder = SAMPLES / "photos"
    folder.mkdir(parents=True, exist_ok=True)
    with Image.open(photo) as opened:
        whole = opened.convert("RGB")
    for view in views:
        widest = 2 * min(view["x"], whole.width - view["x"]) / view["height"]
        whole.crop(crop_box(view, min(PANEL_ASPECT, widest))).save(folder / f"{view['key']}.jpg", quality=88)


def build_model(script: Path, work: Path, model: Path) -> None:
    awake = [caffeinate, "-i"] if (caffeinate := shutil.which("caffeinate")) else []
    command = [*awake, BLENDER, "-b", "--factory-startup", "--python-exit-code", "1", "-P", str(script), "--", str(work)]
    log = work / "blender.log"
    with log.open("w") as output:
        done = subprocess.run(command, stdout=output, stderr=subprocess.STDOUT, timeout=BUILD_SECONDS, env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"})
    if done.returncode != 0:
        raise ReplicaStopped(f"模型没有生成成功，原因见 {log}")
    shutil.copyfile(work / model.name, model)


def capture(work: Path, page: str, views: list[Any]) -> None:
    command = ["node", str(FACTORY / "capture.mjs"), str(work), page, *(view["key"] for view in views)]
    done = subprocess.run(command, cwd=ROOT, timeout=CAPTURE_SECONDS)
    if done.returncode != 0:
        raise ReplicaStopped("网页截图失败")


def compare_view(photo: Image.Image, shot: Path, view: Any, focal: float, distance: float) -> dict[str, Any]:
    size = (round(SHOT_HEIGHT * PHOTO_ASPECT), SHOT_HEIGHT)
    theirs = photo.crop(crop_box(view, PHOTO_ASPECT)).resize(size, Image.Resampling.LANCZOS)
    with Image.open(shot) as opened:
        ours = opened.convert("RGB").resize(size, Image.Resampling.LANCZOS)
    pair = Image.new("RGB", (size[0] * 3, size[1]))
    for index, picture in enumerate((ours, theirs, Image.blend(ours, theirs, 0.5))):
        pair.paste(picture, (index * size[0], 0))
    pair.save(shot.with_name(f"pair_{view['key']}.jpg"), quality=88)
    first, second = np.asarray(ours).astype(float), np.asarray(theirs).astype(float)
    small = [picture[::MATCH_SCALE, ::MATCH_SCALE] for picture in (first, second)]
    meters = view["height"] / SHOT_HEIGHT * MATCH_SCALE * distance / focal
    whole = float(np.hypot(*shift_between(small[0], small[1]))) * meters
    places = {name: None if shift is None else round(shift * meters, 3) for name, shift in zip(PLACES, local_shifts(small[0], small[1]))}
    tones = [
        {"name": name, "ours": median_tone(first, view, patch["box"]), "photo": median_tone(second, view, patch["box"])}
        for name, patch in view["patches"].items()
    ]
    return {"key": view["key"], "label": view["label"], "shiftMeters": round(whole, 3), "places": places, "tones": tones}


def tone_gap(tone: dict[str, Any]) -> int:
    return max(abs(a - b) for a, b in zip(tone["ours"], tone["photo"]))


def verdict(is_within: bool) -> str:
    return "在标准内" if is_within else "超出标准"


def write_report(work: Path, reference: dict[str, Any], results: list[dict[str, Any]]) -> Path:
    assumed = {name: part["assumed"] for name, part in reference["parts"].items() if part.get("assumed")}
    shifts = "".join(f"<tr><td>{escape(result['label'])}<td>{result['shiftMeters'] * 100:.1f} 厘米<td>{escape(misplaced(result))}" for result in results)
    tones = "".join(f"<tr><td>{escape(tone['name'])}<td>{swatch(tone['photo'])}<td>{swatch(tone['ours'])}<td>{tone_gap(tone)}<td>{verdict(tone_gap(tone) <= LARGEST_TONE_GAP)}" for result in results for tone in result["tones"])
    guesses = "".join(f"<li>{escape(name)}：{escape(reason)}" for name, reason in assumed.items())
    pictures = "".join(f"<h2>{escape(result['label'])}</h2><img src='pair_{result['key']}.jpg' alt='左：我们，中：照片，右：叠图'>" for result in results)
    page = f"""<!doctype html><html lang="zh"><meta charset="utf-8"><title>{escape(reference['name'])} 对照报告</title>
<style>body{{font:15px/1.7 system-ui;margin:32px auto;max-width:1200px;padding:0 20px;color:#222;background:#faf8f3}}table{{border-collapse:collapse}}td,th{{padding:4px 16px 4px 0;text-align:left;border-bottom:1px solid #ddd}}img{{width:100%}}i{{display:inline-block;width:28px;height:14px;margin-right:8px;vertical-align:middle}}</style>
<h1>{escape(reference['name'])} 对照报告</h1><p>机位误差 {reference['solved']['errorPixels']} 像素。照片：{escape(reference['photo']['credit'])}</p>
<h2>位置</h2><p>标准是 {LARGEST_SHIFT_METERS * 100:.0f} 厘米。每个画面分九格单独比，「看不清」多半是被树挡住或我们没做，要看下面的叠图。</p><table>{shifts}</table>
<h2>颜色</h2><p>同一位置的中间值，任一通道最多差 {LARGEST_TONE_GAP}。</p><table><tr><th>位置<th>照片<th>我们<th>最大差<th>结论</tr>{tones}</table>
<h2>靠推测的部件</h2><ul>{guesses or '<li>没有'}</ul><p>下面每组三张：我们、照片、叠图。</p>{pictures}</html>"""
    target = work / "report.html"
    target.write_text(page)
    (work / "report.json").write_text(json.dumps({"solved": reference["solved"], "assumed": assumed, "views": results}, ensure_ascii=False, indent=1) + "\n")
    return target


def misplaced(result: dict[str, Any]) -> str:
    wrong = [f"{name} {shift * 100:.0f} 厘米" for name, shift in result["places"].items() if shift is not None and shift > LARGEST_SHIFT_METERS]
    unseen = [name for name, shift in result["places"].items() if shift is None]
    return "；".join([f"局部超出：{'、'.join(wrong)}" if wrong else "局部没有超出", *([f"看不清：{'、'.join(unseen)}"] if unseen else [])])


def swatch(tone: list[int]) -> str:
    return f"<i style='background:rgb({','.join(map(str, tone))})'></i>{' '.join(map(str, tone))}"


def summarize(results: list[dict[str, Any]]) -> None:
    for result in results:
        say(f"  {result['label']}　整体偏移 {result['shiftMeters'] * 100:.1f} 厘米；{misplaced(result)}")
        for tone in result["tones"]:
            say(f"    {tone['name']}　照片 {tone['photo']}　我们 {tone['ours']}　最大差 {tone_gap(tone)}，{verdict(tone_gap(tone) <= LARGEST_TONE_GAP)}")


def make_replica(source: Path) -> None:
    say("1/6 照片和机位")
    photo = fetch_photo(json.loads(source.read_text())["photo"])
    reference = solve(source)
    say(f"  机位误差 {reference['solved']['errorPixels']} 像素，{len(reference['parts'])} 个部件都有依据")
    build = reference["build"]
    work = RAW / "replica" / source.stem
    work.mkdir(parents=True, exist_ok=True)
    ledger, model = work / "ledger.json", SAMPLES / build["model"]
    atlas, cells = SAMPLES / build["atlas"], ROOT / build["cells"]
    say("2/6 从照片取石面")
    mark = fingerprint([photo, source, *FACTORY.glob("photo_*.py")])
    if needs_work(ledger, "stones", mark, [atlas, cells]):
        photo_stones.main(str(photo), str(source), str(atlas), str(cells))
        record_work(ledger, "stones", mark)
    else:
        say("  没有变化，跳过")
    say("3/6 对照照片")
    cut_photo(photo, reference["views"])
    say("4/6 生成模型")
    script = ROOT / build["script"]
    mark = fingerprint([cells, *script.parent.glob("*.py")])
    if needs_work(ledger, "model", mark, [model]):
        build_model(script, work, model)
        record_work(ledger, "model", mark)
    else:
        say("  没有变化，跳过")
    say("5/6 同机位截图")
    capture(work, build["page"], reference["views"])
    say("6/6 比较")
    with Image.open(photo) as opened:
        whole = opened.convert("RGB")
    distance = float(np.linalg.norm(np.array(reference["solved"]["eye"]) - np.array(build["middle"])))
    results = [compare_view(whole, work / f"ours_{view['key']}.png", view, reference["focal"], distance) for view in reference["views"]]
    summarize(results)
    say(f"报告：{write_report(work, reference, results)}")


def main(arguments: list[str]) -> int:
    if len(arguments) != 1:
        say("用法：pnpm replica schools/<学校>/references/<楼>.json")
        return 2
    try:
        make_replica(Path(arguments[0]).resolve())
    except ReplicaStopped as reason:
        say(f"停在这一步：{reason}")
        return 1
    except subprocess.TimeoutExpired as late:
        say(f"停在这一步：超过 {late.timeout:.0f} 秒没有完成")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
