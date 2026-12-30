import json
import unittest
from pathlib import Path

from outline_direction import with_outlines_one_way

SQUARE = [[0, 0], [10, 0], [10, 5], [0, 5]]
SCHOOLS = Path(__file__).resolve().parent.parent / "schools"


class OutlineDirection(unittest.TestCase):
    def test_takes_outlines_that_run_like_the_map(self):
        school = {"outlines": {"Hall": SQUARE}}
        self.assertIs(school, with_outlines_one_way(school))
        self.assertEqual({}, with_outlines_one_way({}))

    def test_names_every_outline_that_runs_the_other_way(self):
        school = {"outlines": {"Hall": SQUARE, "Annex": SQUARE[::-1], "Shed": SQUARE[::-1]}}
        with self.assertRaisesRegex(ValueError, "outlines: Annex, Shed run against the other buildings, so their doors would face inward: turn the list of corners round, north-west, north-east, south-east, south-west"):
            with_outlines_one_way(school)

    def test_does_not_care_where_the_ring_starts(self):
        for start in range(len(SQUARE)):
            with_outlines_one_way({"outlines": {"Hall": SQUARE[start:] + SQUARE[:start]}})

    def test_leaves_an_outline_by_number_to_the_survey_which_turns_it_itself(self):
        with_outlines_one_way({"outlines": {"833374703": SQUARE[::-1]}})

    def test_every_school_here_has_its_outlines_one_way(self):
        for config in sorted(SCHOOLS.glob("*/school.json")):
            with self.subTest(school=config.parent.name):
                with_outlines_one_way(json.loads(config.read_text()))


if __name__ == "__main__":
    unittest.main()
