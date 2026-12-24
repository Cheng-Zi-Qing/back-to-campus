import unittest

from start_school import FIRST_PROGRESS, newest_picture, newest_survey, ring_covers, starting_files

SQUARE = [[-91.6, 41.6], [-91.5, 41.6], [-91.5, 41.7], [-91.6, 41.7], [-91.6, 41.6]]
SPOT = (-91.535, 41.661)


def survey(name, ring, count=10):
    return {"properties": {"name": name, "count": count}, "geometry": {"type": "MultiPolygon", "coordinates": [[ring]]}}


class StartSchool(unittest.TestCase):
    def test_a_ring_covers_only_what_is_inside(self):
        self.assertTrue(ring_covers(SQUARE, SPOT))
        self.assertFalse(ring_covers(SQUARE, (-91.4, 41.661)))

    def test_the_newest_survey_over_the_school_is_chosen(self):
        elsewhere = [[x + 5, y] for x, y in SQUARE]
        surveys = [survey("IA_Full_2008", SQUARE), survey("USGS_LPC_IA_East_2019_LAS_2020", SQUARE), survey("IL_2023", elsewhere)]
        self.assertEqual(newest_survey(surveys, SPOT), "USGS_LPC_IA_East_2019_LAS_2020")

    def test_no_survey_over_the_school_says_so(self):
        with self.assertRaisesRegex(RuntimeError, "no public laser survey"):
            newest_survey([], SPOT)

    def test_the_newest_picture_with_the_school_well_inside_is_chosen(self):
        pictures = [{"id": "at_the_edge", "bbox": [-91.5351, 41.6, -91.4, 41.7], "properties": {"datetime": "2025-01-01"}},
                    {"id": "older", "bbox": [-91.6, 41.6, -91.5, 41.7], "properties": {"datetime": "2021-01-01"}},
                    {"id": "newer", "bbox": [-91.6, 41.6, -91.5, 41.7], "properties": {"datetime": "2023-01-01"}}]
        self.assertEqual(newest_picture(pictures, SPOT), "newer")

    def test_the_files_name_the_school_and_its_sources(self):
        files = starting_files({"id": "xx", "name": "Example University", "operator": "Example"}, SPOT, {"baseElevationMeters": 200, "lidarSurvey": "L", "aerialItem": "A", "mapDate": "2026-01-01T00:00:00Z"})
        self.assertEqual(files["school.json"]["center"], {"latitude": 41.661, "longitude": -91.535})
        self.assertEqual(files["school.json"]["sources"], {"mapDate": "2026-01-01T00:00:00Z", "aerialItem": "A", "lidarSurvey": "L"})
        [first] = files["places.json"]["places"]
        self.assertEqual((first["spot"]["x"], first["spot"]["z"]), (0, 0))

    def test_the_progress_file_starts_with_work_the_harness_can_read(self):
        progress = FIRST_PROGRESS.format(id="xx", name="Example University")
        self.assertTrue(progress.startswith("# Example University"))
        self.assertIn("pnpm harness xx", progress)
        self.assertIn("\n- [ ] ", progress)


if __name__ == "__main__":
    unittest.main()
