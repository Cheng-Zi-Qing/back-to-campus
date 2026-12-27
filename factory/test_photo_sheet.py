import tempfile
import unittest
from pathlib import Path

from PIL import Image

from photo_sheet import CELL, COLUMNS, LABEL, main, pages_of, sheet_of


class PhotoSheetTest(unittest.TestCase):
    def test_puts_every_picture_in_its_own_cell(self) -> None:
        pictures = [(str(index), Image.new("RGB", (960, 840), color)) for index, color in enumerate(("red", "lime", "blue", "red", "blue"))]
        sheet = sheet_of(pictures)
        self.assertEqual(sheet.size, (CELL[0] * COLUMNS, (CELL[1] + LABEL) * 2))
        self.assertEqual(sheet.getpixel((CELL[0] + 100, 100)), (0, 255, 0))
        self.assertEqual(sheet.getpixel((100, CELL[1] + LABEL + 100)), (0, 0, 255))

    def test_leaves_out_what_only_pretends_to_be_a_picture(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "page.jpg").write_text("<html>")
            self.assertEqual(pages_of(Path(folder, "page.jpg")), [])
            with self.assertRaises(SystemExit):
                main(folder, str(Path(folder, "sheet.png")))


if __name__ == "__main__":
    unittest.main()
