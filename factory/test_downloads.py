import tempfile
import unittest
import unittest.mock
import urllib.error
from pathlib import Path

from downloads import Refused, download, kept


def refused():
    raise RuntimeError("download failed")


class Download(unittest.TestCase):
    def test_an_unfinished_answer_is_asked_for_again(self):
        answers = iter([b"half", b"whole"])
        with unittest.mock.patch("downloads.urllib.request.urlopen", lambda *_, **__: unittest.mock.Mock(read=lambda: next(answers))), unittest.mock.patch("downloads.time.sleep"):
            self.assertEqual(download("https://example.org", is_whole=lambda content: content == b"whole"), b"whole")

    def test_a_request_the_server_will_never_accept_is_not_repeated(self):
        refusal = urllib.error.HTTPError("https://example.org", 400, "too many nodes", {}, None)
        with unittest.mock.patch("downloads.urllib.request.urlopen", side_effect=refusal) as asked, self.assertRaises(Refused):
            download("https://example.org")
        self.assertEqual(asked.call_count, 1)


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
