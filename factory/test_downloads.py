import tempfile
import unittest
import unittest.mock
from pathlib import Path

from downloads import download, kept


def refused():
    raise RuntimeError("download failed")


class Download(unittest.TestCase):
    def test_an_unfinished_answer_is_asked_for_again(self):
        answers = iter([b"half", b"whole"])
        with unittest.mock.patch("downloads.urllib.request.urlopen", lambda *_, **__: unittest.mock.Mock(read=lambda: next(answers))), unittest.mock.patch("downloads.time.sleep"):
            self.assertEqual(download("https://example.org", is_whole=lambda content: content == b"whole"), b"whole")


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
