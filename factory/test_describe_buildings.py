import unittest

import describe_buildings

import numpy as np

from describe_buildings import address_of, floor_height, has_level_roofs, has_one_roof, is_pitched, is_sloped, is_university, nearest_street, roof_color, roof_pitch, type_of, without_borrowed_names, without_duplicates, trusted_scan, types_of


def building(**values):
    return {"name": None, "kind": "yes", "levels": None, "ground": 0.0, "eaves": 6.0, "ring": [[0, 0], [12, 0], [12, 10], [0, 10]], **values}


SCHOOL = {"types": {"venue": ["Big Arena"]}}


class PassagesOfABuilding(unittest.TestCase):
    KNOWN = {"building": "Zion", "ring": [[0, 0], [4, 0], [4, 9], [0, 9]], "clearance": 3.2, "evidence": "Street View 2024-06"}

    def test_only_the_building_with_the_name_gets_the_way_through_it(self):
        school = {"passages": [self.KNOWN]}
        self.assertEqual(describe_buildings.passages_of("Zion", school), {"passages": [{"ring": self.KNOWN["ring"], "clearance": 3.2}]})
        self.assertEqual(describe_buildings.passages_of("Hall", school), {})

    def test_a_way_nobody_has_seen_is_refused(self):
        with self.assertRaises(ValueError):
            describe_buildings.passages_of("Zion", {"passages": [{**self.KNOWN, "evidence": ""}]})


class TypeTest(unittest.TestCase):
    def test_known_uses_decide_the_type(self):
        cases = [
            (building(kind="house"), "house"),
            (building(kind="garage"), "garage"),
            (building(kind="apartments"), "apartment"),
            (building(kind="parking"), "ramp"),
            (building(name="Court Street Ramp - Lot 12", kind="commercial"), "ramp"),
            (building(name="Riverside Shelter"), "shelter"),
            (building(name="Lagoon Shelter House"), "campus"),
            (building(name="Saint Marys Church"), "church"),
            (building(name="Some Hall", kind="university"), "campus"),
            (building(kind="dormitory"), "campus"),
            (building(kind="grandstand"), "stand"),
            (building(name="Big Arena", kind="university"), "venue"),
        ]
        for item, expected in cases:
            self.assertEqual(type_of(item, {}, SCHOOL), expected, item)

    def test_unlabelled_buildings_are_told_apart_by_size(self):
        self.assertEqual(type_of(building(ring=[[0, 0], [6, 0], [6, 6], [0, 6]], eaves=3.0), {}, SCHOOL), "garage")
        self.assertEqual(type_of(building(), {}, SCHOOL), "house")
        self.assertEqual(type_of(building(ring=[[0, 0], [40, 0], [40, 20], [0, 20]], eaves=9.0), {}, SCHOOL), "block")

    def test_a_shop_tag_makes_a_small_unlabelled_building_a_shop(self):
        self.assertEqual(type_of(building(), {"amenity": "restaurant"}, SCHOOL), "shop")


class RampTest(unittest.TestCase):
    def test_knows_a_parking_ramp_by_its_kind_or_its_name(self):
        self.assertTrue(describe_buildings.is_ramp({"building": "parking"}))
        self.assertTrue(describe_buildings.is_ramp({"building": "yes", "name": "Hospital Parking Ramp 3"}))
        self.assertFalse(describe_buildings.is_ramp({"building": "yes", "name": "Parking Booth"}))
        self.assertFalse(describe_buildings.is_ramp({"building": "university", "name": "Trowbridge Hall"}))


class NeighbourTest(unittest.TestCase):
    def test_a_bare_roof_is_a_canopy_and_a_picnic_roof_a_shelter(self):
        self.assertEqual(type_of(building(kind="roof"), {}, SCHOOL), "canopy")
        self.assertEqual(type_of(building(kind="roof", name="Corner Fuel"), {"amenity": "fuel"}, SCHOOL), "canopy")
        self.assertEqual(type_of(building(kind="roof"), {"amenity": "shelter"}, SCHOOL), "shelter")
        self.assertEqual(type_of(building(name="Shelter 4"), {"amenity": "shelter"}, SCHOOL), "shelter")

    def test_a_covered_bridge_is_a_skywalk(self):
        self.assertEqual(type_of(building(), {"man_made": "bridge"}, SCHOOL), "skywalk")
        self.assertEqual(type_of(building(kind="corridor"), {}, SCHOOL), "skywalk")

    def test_a_guessed_house_against_a_large_building_is_part_of_the_block(self):
        hall = building(id=1, name="Some Hall", ring=[[12, 0], [50, 0], [50, 30], [12, 30]])
        attached, apart = building(id=2), building(id=3, ring=[[-20, 0], [-8, 0], [-8, 10], [-20, 10]])
        said = building(id=4, kind="house")
        self.assertEqual(types_of([hall, attached, apart, said], {}, SCHOOL), {1: "campus", 2: "block", 3: "house", 4: "house"})

    def test_touching_with_one_corner_is_not_sharing_a_wall(self):
        hall = building(id=1, name="Some Hall", ring=[[12, 10], [50, 10], [50, 30], [12, 30]])
        self.assertEqual(types_of([hall, building(id=2)], {}, SCHOOL)[2], "house")


class LookTest(unittest.TestCase):
    def test_an_unnamed_copy_of_a_named_building_is_dropped(self):
        named, copy = building(name="110 East Bloomington"), building()
        neighbour = building(ring=[[20, 0], [32, 0], [32, 10], [20, 10]])
        self.assertEqual(without_duplicates([copy, named, neighbour]), [named, neighbour])

    def test_a_back_house_mapped_under_its_neighbours_name_loses_it(self):
        front, back = building(name="110 East Bloomington"), building(name="110 East Bloomington", ring=[[0, 20], [12, 20], [12, 30], [0, 30]])
        names = [entry["name"] for entry in without_borrowed_names([front, back], {"unnamed": [{"at": [6, 25]}]})]
        self.assertEqual(names, ["110 East Bloomington", None])

    def test_a_street_that_clips_the_wall_still_counts_as_outside_that_wall(self):
        hall = {"ring": [[0, 0], [10, 0], [10, 40], [0, 40]]}
        x, z = nearest_street(hall, [{"kind": "residential", "points": [[-30, 39.6], [40, 39.6]]}])
        self.assertGreater(z, 40)
        self.assertTrue(0 <= x <= 10)

    def test_nearest_street_point_is_found_along_a_long_segment(self):
        roads = [{"kind": "residential", "points": [[-50, 20], [50, 20]]}, {"kind": "footway", "points": [[-50, 11], [50, 11]]}]
        x, z = nearest_street(building(), roads)
        self.assertAlmostEqual(z, 20)
        self.assertLess(abs(x - 6), 1.5)

    def test_only_university_buildings_carry_its_sign(self):
        school = {"scope": {"operator": "University of Iowa"}, "university": {"also": ["Visual Arts Building"], "not": ["Phi Delta Theta"]}}
        belongs = lambda name, kind, operator="": is_university({"name": name, "kind": kind}, {"operator": operator}, school)
        self.assertTrue(belongs("Jessup Hall", "university"))
        self.assertTrue(belongs("Visual Arts Building", "yes"))
        self.assertTrue(belongs("Danforth Chapel", "yes", "University of Iowa"))
        self.assertFalse(belongs("Phi Delta Theta", "dormitory"))
        self.assertFalse(belongs("Zion Lutheran Church", "church"))
        self.assertFalse(belongs(None, "university"))

    def test_an_address_needs_both_number_and_street(self):
        self.assertEqual(address_of({"addr:housenumber": "5", "addr:street": "West Jefferson Street"}), "5 West Jefferson Street")
        self.assertIsNone(address_of({"addr:street": "West Jefferson Street"}))

    def test_tree_cover_does_not_color_the_roof(self):
        pixels = np.array([[120, 118, 116]] * 6 + [[60, 95, 40]] * 30)
        self.assertEqual(roof_color(pixels), "#787674")
        self.assertIsNone(roof_color(np.array([[60, 95, 40]] * 30)))

    def test_slope_tells_a_pitched_roof_from_a_flat_one(self):
        columns = np.tile(np.arange(20.0), (12, 1))
        inside = np.ones(columns.shape, bool)
        self.assertTrue(is_pitched(np.minimum(columns, 19 - columns) * 0.6, inside))
        self.assertFalse(is_pitched(np.full(columns.shape, 8.0), inside))

    def test_a_gently_sloping_roof_is_still_pitched(self):
        columns = np.tile(np.arange(20.0), (12, 1))
        self.assertTrue(is_pitched(np.minimum(columns, 19 - columns) * 0.2, np.ones(columns.shape, bool)))

    def test_a_flat_roof_with_a_machine_room_stays_flat(self):
        heights = np.full((20, 30), 8.0)
        heights[8:12, 12:18] = 11.0
        self.assertFalse(is_pitched(heights, np.ones(heights.shape, bool)))

    def test_a_flat_roof_between_parapets_and_machines_is_level(self):
        heights, inside = np.full((30, 18), 7.8), np.ones((30, 18), bool)
        heights[:, np.arange(18) % 8 < 4] = 8.8
        self.assertTrue(is_pitched(heights, inside))
        self.assertTrue(has_level_roofs("campus", heights, inside))

    def test_a_gable_and_a_small_house_are_not_level(self):
        columns = np.tile(np.arange(20.0), (12, 1))
        gable, inside = np.minimum(columns, 19 - columns) * 0.2, np.ones(columns.shape, bool)
        self.assertFalse(has_level_roofs("campus", gable, inside))
        self.assertFalse(has_level_roofs("house", np.full(columns.shape, 8.0), inside))

    def test_moving_the_measurements_by_a_metre_does_not_change_the_answer(self):
        columns = np.tile(np.arange(24.0), (16, 1))
        gable = np.minimum(columns, 23 - columns) * 0.3
        inside = np.zeros(columns.shape, bool)
        inside[2:14, 3:20] = True
        self.assertEqual({is_pitched(np.roll(gable, across, axis=1), inside) for across in (-1, 0, 1)}, {True})

    def test_a_roof_seen_flat_in_a_photo_overrules_the_measurements(self):
        school = {"looks": {"Clinic": {"roof": "flat"}, "House": {"roof": "hip"}}}
        self.assertFalse(is_sloped("Clinic", True, school))
        self.assertTrue(is_sloped("House", False, school))
        self.assertTrue(is_sloped("Unknown", True, school))

    def test_a_roof_scan_that_caught_the_trusses_is_set_aside(self):
        scanned = {"tiers": [{"top": 14}], "isRoofMeasured": True}
        self.assertEqual(trusted_scan(scanned, None), scanned)
        self.assertEqual(trusted_scan(scanned, {"wall": "metal"}), scanned)
        self.assertEqual(trusted_scan(scanned, {"roofScan": "tiers"}), {"tiers": [{"top": 14}], "isRoofMeasured": False})
        self.assertEqual(trusted_scan(scanned, {"roofScan": "none"}), {"tiers": [], "isRoofMeasured": False})

    def test_the_measured_pitch_is_the_slope_of_the_roof(self):
        columns = np.tile(np.arange(14.0), (18, 1))
        inside = np.ones(columns.shape, bool)
        for pitch in (0.2, 0.45, 0.9):
            self.assertAlmostEqual(roof_pitch(np.minimum(columns, 13 - columns) * pitch, inside), pitch, delta=0.03)
        self.assertIsNone(roof_pitch(np.ones((3, 3)), np.ones((3, 3), bool)))

    def test_a_booth_too_small_to_judge_is_flat(self):
        self.assertFalse(is_pitched(np.arange(9.0).reshape(3, 3), np.ones((3, 3), bool)))


class FloorHeightTest(unittest.TestCase):
    def test_a_known_storey_count_sets_the_height(self):
        self.assertEqual(floor_height(building(levels="8", roof=24.0), "campus"), 3.0)

    def test_an_unlikely_storey_count_is_ignored(self):
        self.assertIsNone(floor_height(building(levels="1", roof=24.0), "campus"))
        self.assertIsNone(floor_height(building(levels="two", roof=6.0), "campus"))

    def test_dormitories_have_low_storeys(self):
        self.assertEqual(floor_height(building(name="Hill Residence Hall", roof=30.0), "campus"), 3.1)
        self.assertEqual(floor_height(building(kind="dormitory", roof=30.0), "campus"), 3.1)
        self.assertIsNone(floor_height(building(name="Physics Hall", roof=30.0), "campus"))


class OneRoofTest(unittest.TestCase):
    INSIDE = np.pad(np.ones((12, 20), bool), 2)
    FLAT = np.full((16, 24), 6.0)
    GABLE = np.repeat((12 - np.abs(np.arange(16.0) - 7.5) * 0.7)[:, None], 24, axis=1)

    def test_a_house_is_never_stepped(self):
        self.assertTrue(has_one_roof("house", self.FLAT, self.INSIDE))

    def test_an_apartment_is_one_roof_only_when_it_slopes(self):
        self.assertTrue(has_one_roof("apartment", self.GABLE, self.INSIDE))
        self.assertFalse(has_one_roof("apartment", self.FLAT, self.INSIDE))

    def test_a_hall_may_be_stepped(self):
        self.assertFalse(has_one_roof("campus", self.GABLE, self.INSIDE))


class NamedFactsTest(unittest.TestCase):
    def test_finds_the_look_under_the_corrected_name(self):
        school = {"nameFixes": {"Old Name": "Public Health"}, "looks": {"Public Health": {"wall": "stone"}}}
        self.assertEqual(describe_buildings.named_facts("Old Name", school), {"name": "Public Health", "look": {"wall": "stone"}})

    def test_names_a_building_the_public_map_left_without_a_name(self):
        self.assertEqual(describe_buildings.named_facts(None, {"nameFixes": {"7": "Corner House"}}, identity=7)["name"], "Corner House")
        self.assertIsNone(describe_buildings.named_facts(None, {"nameFixes": {"7": "Corner House"}}, identity=8)["name"])

    def test_has_no_look_without_a_photo(self):
        self.assertEqual(describe_buildings.named_facts("Barn", {}), {"name": "Barn", "look": None})


if __name__ == "__main__":
    unittest.main()
