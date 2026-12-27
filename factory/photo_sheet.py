import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps, UnidentifiedImageError

PICTURES = (".jpg", ".jpeg", ".png", ".webp")
CELL = (480, 420)
LABEL = 20
COLUMNS = 4
USAGE = "usage: pnpm photo:sheet <folder with photos and PDFs> <sheet.jpg outside the project>"


def pages_of(file: Path) -> list[tuple[str, Image.Image]]:
    if file.suffix.lower() == ".pdf":
        import pypdfium2

        return [(f"{file.name} page {index + 1}", page.render(scale=2).to_pil()) for index, page in enumerate(pypdfium2.PdfDocument(file))]
    try:
        with Image.open(file) as opened:
            return [(file.name, ImageOps.exif_transpose(opened).convert("RGB"))]
    except UnidentifiedImageError:
        print(f"{file.name} is not a picture, left out")
        return []


def sheet_of(pictures: list[tuple[str, Image.Image]]) -> Image.Image:
    rows = -(-len(pictures) // COLUMNS)
    sheet = Image.new("RGB", (CELL[0] * COLUMNS, (CELL[1] + LABEL) * rows), "white")
    draw = ImageDraw.Draw(sheet)
    for index, (name, picture) in enumerate(pictures):
        left, top = index % COLUMNS * CELL[0], index // COLUMNS * (CELL[1] + LABEL)
        sheet.paste(ImageOps.contain(picture.convert("RGB"), CELL), (left, top))
        draw.text((left + 4, top + CELL[1] + 4), f"{name}  {picture.width} x {picture.height}", fill="black")
    return sheet


def main(folder: str, target: str) -> None:
    files = sorted(file for file in Path(folder).iterdir() if file.suffix.lower() in (*PICTURES, ".pdf"))
    pictures = [page for file in files for page in pages_of(file)]
    if not pictures:
        raise SystemExit(f"no photos in {folder}")
    sheet_of(pictures).save(target, quality=85)
    print(f"{len(pictures)} pictures on {target}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(USAGE)
    main(*sys.argv[1:])
