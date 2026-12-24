"""Contact sheets from a school's own building directory, for buildings whose wall material is still unknown."""
import html
import io
import json
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
AGENT = {"User-Agent": "campus-map-fetch/1.0"}
KEPT_PIXELS = 1400
CELL = (620, 430)
COLUMNS = 3
PER_SHEET = 9
LABEL = 28
WORKERS = 2
PAUSE_SECONDS = 0.5
FILLER = {"building", "buildings", "hall", "center", "centre", "the", "for", "of", "and", "university", "residence", "college"}


def telling_words(name, school_words=frozenset()):
    words = re.findall(r"[a-z0-9]+", html.unescape(name).lower())
    telling = frozenset(word for word in words if word not in FILLER | school_words)
    return telling or frozenset(words)


def directory_entries(page, link):
    pattern = re.escape(link).replace(r"\{number\}", r"([\w-]+)")
    return [(number, html.unescape(name).strip()) for number, name in re.findall(rf'<a href="{pattern}"[^>]*>([^<]+)', page)]


def best_entry(name, entries, school_words=frozenset()):
    words = telling_words(name, school_words)
    listed = [(telling_words(entry, school_words), number, entry) for number, entry in entries]
    scored = [(len(words & known) / len(words | known), number, entry) for known, number, entry in listed]
    score, number, entry = max(scored, default=(0, None, None))
    is_contained = entry is not None and telling_words(entry, school_words) <= words
    return (number, entry) if score >= 0.75 or (score >= 0.6 and is_contained) else None


def is_unknown(building, school):
    listed = {name for names in school["facades"].values() for name in names}
    return building["isUniversity"] and not building["isLandmark"] and building["type"] == "campus" and building["name"] not in listed and building["name"] not in school.get("looks", {})


def is_only_classed(building, school):
    listed = {name for names in school["facades"].values() for name in names}
    return building["name"] in listed and building["name"] not in school.get("looks", {}) and not building["isLandmark"] and building["type"] == "campus"


def volume(building):
    ring = building["ring"]
    area = abs(sum(ax * bz - bx * az for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]))) / 2
    return area * max(3, building["roof"] - building["ground"])


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=30) as reply:
        return reply.read()


def photo_of(number, address, kept):
    path = kept / f"{number}.jpg"
    if not path.exists():
        photo = ImageOps.exif_transpose(Image.open(io.BytesIO(fetch(address.format(number=number))))).convert("RGB")
        photo.thumbnail((KEPT_PIXELS, KEPT_PIXELS))
        photo.save(path, quality=88)
        time.sleep(PAUSE_SECONDS)
    return path


def look_up(building, entries, directory, kept):
    entry = best_entry(building["name"] or "", entries, frozenset(directory.get("schoolWords", [])))
    if entry is None:
        return building, None, "not in the directory"
    try:
        return building, photo_of(entry[0], directory["photo"], kept), entry[1]
    except (OSError, ValueError) as error:
        return building, None, f"{entry[1]}: {error}"


def sheet(rows):
    lines = -(-len(rows) // COLUMNS)
    page = Image.new("RGB", (CELL[0] * COLUMNS, (CELL[1] + LABEL) * lines), "white")
    draw = ImageDraw.Draw(page)
    font = ImageFont.load_default(20)
    for index, (building, path, _) in enumerate(rows):
        left, top = index % COLUMNS * CELL[0], index // COLUMNS * (CELL[1] + LABEL)
        draw.text((left + 6, top + 3), building["name"], fill="black", font=font)
        page.paste(ImageOps.pad(Image.open(path), CELL, color="white"), (left, top + LABEL))
    return page


def main(school_id, folder):
    school = json.loads((ROOT / "schools" / school_id / "school.json").read_text())
    directory = school["buildingDirectory"]
    buildings = json.loads((ROOT / "public" / "schools" / school_id / "map.json").read_text())["buildings"]
    entries = directory_entries(fetch(directory["index"]).decode(), directory["link"])
    unknown = sorted((item for item in buildings if is_unknown(item, school) or is_only_classed(item, school)), key=volume, reverse=True)
    kept = ROOT / "data" / "raw" / "facades" / school_id
    kept.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(WORKERS) as pool:
        rows = list(pool.map(lambda item: look_up(item, entries, directory, kept), unknown))
    target = Path(folder)
    target.mkdir(parents=True, exist_ok=True)
    found = [row for row in rows if row[1] is not None]
    for start in range(0, len(found), PER_SHEET):
        sheet(found[start:start + PER_SHEET]).save(target / f"sheet{start // PER_SHEET + 1}.jpg", quality=88)
    print(f"directory {len(entries)}, unknown {len(unknown)}, with photo {len(found)}")
    school_words = frozenset(directory.get("schoolWords", []))
    for building, path, note in rows:
        if path is None or telling_words(building["name"], school_words) != telling_words(note, school_words):
            print(f'{"photo" if path else "NONE "}  {building["name"]}  <-  {note}')


if __name__ == "__main__":
    main(*sys.argv[1:])
