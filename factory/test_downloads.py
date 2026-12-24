import tempfile
import unittest
from pathlib import Path

from downloads import kept


def refused():
    raise RuntimeError("download failed")


class Kept(unittest.TestCase):
    def test_a_piece_already_on_disk_is_not_fetched_again(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertEqual(kept(Path(folder), "a.png", lambda: b"picture"), b"picture")
            self.assertEqual(kept(Path(folder), "a.png", refused), b"picture")

    def test_a_failed_piece_leaves_nothing_behind(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaises(RuntimeError):
                kept(Path(folder), "a.png", refused)
            self.assertEqual(list(Path(folder).iterdir()), [])


if __name__ == "__main__":
    unittest.main()
