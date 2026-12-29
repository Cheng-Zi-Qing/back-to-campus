import unittest

from added_buildings import with_added_buildings

STORE = (8, {"building": "yes"}, [(9, 0), (14, 0), (14, 4), (9, 0)])
STREET = (9, {"highway": "service"}, [(0, 0), (30, 0)])
HOUSE = {"ring": [[20, 0], [26, 0], [26, 8], [20, 8]], "kind": "house", "evidence": "Street View 2024-06"}


class AddedBuildings(unittest.TestCase):
    def test_puts_a_building_the_public_map_lacks_on_the_map_with_a_closed_ring(self):
        features = with_added_buildings([STORE, STREET], {"addedBuildings": [HOUSE]})
        self.assertEqual([STORE, STREET], features[:2])
        self.assertEqual([({"building": "house"}, [(20, 0), (26, 0), (26, 8), (20, 8), (20, 0)])], [added[1:] for added in features[2:]])

    def test_takes_a_name_only_when_one_is_known(self):
        named = with_added_buildings([], {"addedBuildings": [{**HOUSE, "name": "Rose House"}]})
        self.assertEqual({"building": "house", "name": "Rose House"}, named[0][1])

    def test_keeps_the_number_of_a_building_when_others_are_added_before_it(self):
        shed = {**HOUSE, "ring": [[40, 0], [44, 0], [44, 4]], "kind": "shed"}
        alone = with_added_buildings([], {"addedBuildings": [HOUSE]})[0][0]
        after = with_added_buildings([], {"addedBuildings": [shed, HOUSE]})
        self.assertEqual(alone, after[1][0])
        self.assertNotEqual(alone, after[0][0])
        self.assertLess(alone, 0)

    def test_leaves_the_map_alone_without_the_setting(self):
        self.assertEqual([STORE], with_added_buildings([STORE], {}))

    def test_refuses_an_entry_without_evidence(self):
        for evidence in ({}, {"evidence": " "}):
            with self.assertRaisesRegex(ValueError, "addedBuildings: the house at 20,0 has no evidence"):
                with_added_buildings([], {"addedBuildings": [{"ring": HOUSE["ring"], "kind": "house", **evidence}]})

    def test_refuses_an_entry_once_the_public_map_has_the_building(self):
        mapped = (77, {"building": "house"}, [(19, -1), (27, -1), (27, 9), (19, 9), (19, -1)])
        with self.assertRaisesRegex(ValueError, "addedBuildings: the house at 20,0 stands on 77 of the public map, take the entry out"):
            with_added_buildings([mapped], {"addedBuildings": [HOUSE]})


if __name__ == "__main__":
    unittest.main()
