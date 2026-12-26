import unittest

from split_footprints import split_ways, tags_of_parts

HOSPITAL = {"building": "hospital", "name": "Whole"}
RING = [(0, 0), (10, 0), (10, 5), (6, 5), (6, 8), (10, 8), (10, 20), (0, 20), (0, 8), (4, 8), (4, 5), (0, 5), (0, 0)]
SCHOOL = {"splitFootprints": [{"of": 7, "between": [[6.1, 8], [4, 8.1]], "parts": [{"id": 7, "name": "North", "inside": [2, 2]}, {"id": 70, "name": "South", "inside": [5, 15]}]}]}


def area_of(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2


class SplitFootprints(unittest.TestCase):
    def test_an_outline_redrawn_by_number_is_the_one_that_gets_measured(self):
        redrawn = {"outlines": {"9": [[1, 1], [5, 1], [5, 4]], "Hospital": [[0, 0]]}}
        ways = split_ways([(9, {}, RING), (7, HOSPITAL, RING)], redrawn)
        self.assertEqual(ways[0], (9, {}, [(1, 1), (5, 1), (5, 4), (1, 1)]))
        self.assertEqual(ways[1][2], RING)

    def test_cuts_one_building_into_two_closed_rings(self):
        parts = list(split_ways([(7, HOSPITAL, RING)], SCHOOL))
        self.assertEqual([(7, "North"), (70, "South")], [(identity, tags["name"]) for identity, tags, _ in parts])
        for _, _, ring in parts:
            self.assertEqual(ring[0], ring[-1])
        self.assertIn((0, 0), parts[0][2])
        self.assertIn((10, 20), parts[1][2])

    def test_cuts_along_a_bent_line_whichever_end_comes_first(self):
        there = {"of": 7, "between": [[10, 8], [0, 20]], "along": [[8, 12], [2, 14]], "parts": [{"id": 7, "inside": [2, 10]}, {"id": 70, "inside": [9, 19]}]}
        back = {**there, "between": there["between"][::-1], "along": there["along"][::-1]}
        for split in (there, back):
            north, south = [ring for _, _, ring in split_ways([(7, HOSPITAL, RING)], {"splitFootprints": [split]})]
            for ring in (north, south):
                self.assertEqual(ring[0], ring[-1])
                self.assertTrue({(8, 12), (2, 14)} <= set(ring))
            self.assertAlmostEqual(area_of(RING), area_of(north) + area_of(south))

    def test_loses_no_corner(self):
        parts = list(split_ways([(7, HOSPITAL, RING)], SCHOOL))
        self.assertEqual(set(RING), {corner for _, _, ring in parts for corner in ring})

    def test_cuts_a_piece_again(self):
        again = {"splitFootprints": [*SCHOOL["splitFootprints"], {"of": 70, "between": [[10, 8], [0, 20]], "parts": [{"id": 70, "name": "South", "inside": [2, 10]}, {"id": 71, "name": "Corner", "inside": [9, 19]}]}]}
        self.assertEqual(["North", "South", "Corner"], [tags["name"] for _, tags, _ in split_ways([(7, HOSPITAL, RING)], again)])
        self.assertEqual({"building": "hospital", "name": "Corner"}, tags_of_parts({7: HOSPITAL}, again)[71])

    def test_does_not_care_where_the_ring_starts(self):
        turned = RING[7:-1] + RING[:8]
        self.assertEqual([set(ring) for _, _, ring in split_ways([(7, HOSPITAL, RING)], SCHOOL)], [set(ring) for _, _, ring in split_ways([(7, HOSPITAL, turned)], SCHOOL)])

    def test_refuses_a_part_that_lies_outside(self):
        lost = {"splitFootprints": [{"of": 7, "between": [[6.1, 8], [4, 8.1]], "parts": [{"id": 7, "name": "Lost", "inside": [50, 50]}]}]}
        with self.assertRaisesRegex(ValueError, "Lost is inside 0 pieces"):
            list(split_ways([(7, HOSPITAL, RING)], lost))

    def test_leaves_other_buildings_alone(self):
        self.assertEqual([(8, HOSPITAL, RING)], list(split_ways([(8, HOSPITAL, RING)], SCHOOL)))
        self.assertEqual([(7, HOSPITAL, RING)], list(split_ways([(7, HOSPITAL, RING)], {})))

    def test_gives_each_part_the_tags_of_the_whole(self):
        found = tags_of_parts({7: HOSPITAL}, SCHOOL)
        self.assertEqual({"building": "hospital", "name": "South"}, found[70])
        self.assertEqual("North", found[7]["name"])

    def test_a_house_without_a_name_can_be_cut(self):
        house = {"building": "apartments"}
        cut = {"splitFootprints": [{"of": 7, "between": [[6.1, 8], [4, 8.1]], "parts": [{"id": 7, "inside": [2, 2]}, {"id": 70, "inside": [5, 15]}]}]}
        self.assertEqual([(7, house), (70, house)], [(identity, tags) for identity, tags, _ in split_ways([(7, house, RING)], cut)])
        self.assertEqual({7: house, 70: house}, tags_of_parts({7: house}, cut))


if __name__ == "__main__":
    unittest.main()
