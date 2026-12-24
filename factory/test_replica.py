import tempfile
import unittest
from pathlib import Path

import numpy as np

from photo_check import PHOTO_ASPECT, crop_box, local_shifts, median_tone, shift_between
from replica import fingerprint, missing_evidence, needs_work, record_work


def scene(size: int = 240) -> np.ndarray:
    rng = np.random.default_rng(7)
    picture = np.full((size, size, 3), 120.0)
    for _ in range(40):
        x, y, width, height = rng.integers(10, size - 60, 2).tolist() + rng.integers(8, 50, 2).tolist()
        picture[y : y + height, x : x + width] = rng.uniform(20, 230, 3)
    return picture


class PhotoCheckTest(unittest.TestCase):
    def test_crop_is_centered_on_the_view(self) -> None:
        self.assertEqual(crop_box({"x": 1000, "y": 800, "height": 500}, 0.9), (775, 550, 1225, 1050))

    def test_shift_is_found_even_when_brightness_differs(self) -> None:
        picture = scene()
        moved = np.roll(picture, (3, -5), axis=(0, 1)) * 0.7 + 20
        self.assertEqual(shift_between(picture, moved), (-5, 3))

    def test_identical_pictures_have_no_shift(self) -> None:
        self.assertEqual(shift_between(scene(), scene()), (0, 0))

    def test_only_the_misplaced_area_is_reported_and_unmatched_areas_stay_unknown(self) -> None:
        ours = scene(480)
        theirs = ours.copy()
        theirs[160:320, 160:320] = np.roll(ours[160:320, 160:320], 6, axis=1)
        theirs[320:, 320:] = np.random.default_rng(3).uniform(0, 255, (160, 160, 3))
        shifts = local_shifts(ours, theirs)
        self.assertEqual((shifts[0], shifts[4], shifts[8]), (0.0, 6.0, None))

    def test_tone_is_read_at_the_same_photo_pixels_whatever_the_shot_size(self) -> None:
        view = {"x": 1000, "y": 800, "height": 500}
        shot = np.zeros((1000, round(1000 * PHOTO_ASPECT), 3))
        shot[200:400, 100:300] = (10, 20, 30)
        self.assertEqual(median_tone(shot, view, [830, 655, 920, 745]), [10, 20, 30])


class GateTest(unittest.TestCase):
    def test_a_part_without_measurement_or_reason_is_reported(self) -> None:
        parts = {"柱身": {"measures": ["drum1"]}, "回字框": {"measures": ["coffer"]}, "后排柱距": {"assumed": "照片没拍到"}, "檐口": {}}
        self.assertEqual(missing_evidence(parts, {"drum1": {}}), ["回字框：缺少实测点 coffer", "檐口：没有实测点，也没写推测理由"])


class RepeatWorkTest(unittest.TestCase):
    def test_work_repeats_only_after_an_input_changes_or_the_output_is_gone(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            source, output, ledger = (Path(folder) / name for name in ("in.txt", "out.txt", "ledger.json"))
            source.write_text("one")
            self.assertTrue(needs_work(ledger, "model", fingerprint([source]), [output]))
            output.write_text("made")
            record_work(ledger, "model", fingerprint([source]))
            self.assertFalse(needs_work(ledger, "model", fingerprint([source]), [output]))
            source.write_text("two")
            self.assertTrue(needs_work(ledger, "model", fingerprint([source]), [output]))
            record_work(ledger, "model", fingerprint([source]))
            output.unlink()
            self.assertTrue(needs_work(ledger, "model", fingerprint([source]), [output]))


if __name__ == "__main__":
    unittest.main()
