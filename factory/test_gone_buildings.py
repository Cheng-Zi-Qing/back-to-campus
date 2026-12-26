import unittest

from gone_buildings import parted_by_gone

CANOPY = (7, {"building": "roof"}, [(0, 0), (4, 0), (4, 4)])
STORE = (8, {"building": "yes"}, [(9, 0), (14, 0), (14, 4)])
SCHOOL = {"goneBuildings": [{"id": 7, "evidence": "Street View 2025-08"}]}


class GoneBuildings(unittest.TestCase):
    def test_takes_a_building_that_was_torn_down_off_the_map(self):
        standing, gone = parted_by_gone([CANOPY, STORE], SCHOOL)
        self.assertEqual([STORE], standing)
        self.assertEqual([CANOPY], gone)

    def test_leaves_everything_standing_without_the_setting(self):
        self.assertEqual(([CANOPY, STORE], []), parted_by_gone([CANOPY, STORE], {}))

    def test_refuses_an_entry_the_public_map_no_longer_has(self):
        with self.assertRaisesRegex(ValueError, "goneBuildings: 7 is not on the public map"):
            parted_by_gone([STORE], SCHOOL)


if __name__ == "__main__":
    unittest.main()
