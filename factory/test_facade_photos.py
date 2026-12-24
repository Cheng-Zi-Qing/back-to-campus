import unittest

from facade_photos import best_entry, directory_entries, is_only_classed, is_unknown

LINK = "/building/{number}"
ENTRIES = [("0391", "Mayflower Hall"), ("0116", "Slater Hall"), ("0019", "Sciences Library"), ("0293", "Hardin Library for Health Sciences"), ("0018", "Biology Building"), ("0448", "Biology Building East")]


class FacadePhotosTest(unittest.TestCase):
    def test_reads_numbers_and_names_from_the_directory(self):
        page = '<a href="/building/0391" hreflang="en">Mayflower Hall</a><a href="/buildings">All</a><a href="/building/0166-A1">Building A1 &amp; B</a>'
        self.assertEqual(directory_entries(page, LINK), [("0391", "Mayflower Hall"), ("0166-A1", "Building A1 & B")])

    def test_ignores_the_words_a_school_puts_in_every_name(self):
        entries = [("0100", "Lakeside Boathouse")]
        self.assertIsNone(best_entry("LU Rowing Boathouse Lakeside University", [("0100", "Boathouse Rowing Annex Pier")]))
        self.assertEqual(best_entry("LU Boathouse", entries, frozenset({"lu", "lakeside"}))[0], "0100")

    def test_matches_a_name_written_differently(self):
        self.assertEqual(best_entry("Mayflower Residence Hall", ENTRIES)[0], "0391")
        self.assertEqual(best_entry("Hardin Library for the Health Sciences", ENTRIES)[0], "0293")

    def test_keeps_similar_names_apart(self):
        self.assertEqual(best_entry("Biology Building East", ENTRIES)[0], "0448")
        self.assertEqual(best_entry("Biology Building", ENTRIES)[0], "0018")

    def test_gives_nothing_rather_than_a_wrong_building(self):
        self.assertIsNone(best_entry("Dental Science Building", ENTRIES))

    def test_rejects_a_branch_with_an_extra_place_name(self):
        self.assertIsNone(best_entry("University of Iowa Health Care", [("0691", "UI Health Care - Urbandale")]))

    def test_accepts_a_directory_name_that_is_shorter(self):
        self.assertEqual(best_entry("Stead Family Children's Hospital", [("0400", "Children's Hospital")])[0], "0400")

    def test_skips_buildings_whose_wall_is_already_known(self):
        school = {"facades": {"redBrick": ["Halsey Hall"]}}
        hall = {"isUniversity": True, "isLandmark": False, "type": "campus", "name": "Halsey Hall"}
        self.assertFalse(is_unknown(hall, school))
        self.assertTrue(is_unknown({**hall, "name": "North Hall"}, school))
        self.assertFalse(is_unknown({**hall, "name": "North Hall"}, {**school, "looks": {"North Hall": {}}}))

    def test_a_hall_classed_by_hand_still_wants_its_photo(self):
        school = {"facades": {"redBrick": ["Halsey Hall"]}}
        hall = {"name": "Halsey Hall", "isLandmark": False, "type": "campus"}
        self.assertTrue(is_only_classed(hall, school))
        self.assertFalse(is_only_classed({**hall, "isLandmark": True}, school))
        self.assertFalse(is_only_classed(hall, {**school, "looks": {"Halsey Hall": {}}}))


if __name__ == "__main__":
    unittest.main()
