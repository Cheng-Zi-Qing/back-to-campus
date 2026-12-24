import unittest

from downloads import Refused
from osm_api import area_elements, drawn_elements, with_shapes

BOX = {"west": 0, "south": 0, "east": 2, "north": 2}


def node(identity, lon, lat, **tags):
    return {"type": "node", "id": identity, "lon": lon, "lat": lat, **({"tags": tags} if tags else {})}


def way(identity, nodes, **tags):
    return {"type": "way", "id": identity, "nodes": nodes, "tags": tags}


HOUSE = [node(1, 0, 0), node(2, 1, 0), node(3, 1, 1), way(10, [1, 2, 3, 1], building="yes")]


class WithShapes(unittest.TestCase):
    def test_a_way_carries_its_points_and_bounds(self):
        [house] = with_shapes(HOUSE)
        self.assertEqual(house["geometry"][1], {"lat": 0, "lon": 1})
        self.assertEqual(house["bounds"], {"minlat": 0, "minlon": 0, "maxlat": 1, "maxlon": 1})

    def test_a_relation_carries_the_points_of_its_members(self):
        pond = {"type": "relation", "id": 5, "tags": {"natural": "water"}, "members": [{"type": "way", "ref": 10, "role": "outer"}, {"type": "way", "ref": 99, "role": "inner"}]}
        found = with_shapes([*HOUSE, pond])[-1]
        self.assertEqual(len(found["members"][0]["geometry"]), 4)
        self.assertNotIn("geometry", found["members"][1])

    def test_only_what_the_map_draws_is_kept(self):
        extra = [node(6, 1, 1, natural="tree"), node(7, 1, 1, entrance="main"), node(8, 1, 1, shop="tea"), way(11, [1, 2], power="line")]
        self.assertEqual([element["id"] for element in with_shapes([*HOUSE, *extra])], [6, 7, 10])


class AreaElements(unittest.TestCase):
    def test_an_area_with_too_much_in_it_is_asked_for_in_quarters(self):
        asked = []

        def read(path):
            asked.append(path)
            if len(asked) == 1:
                raise Refused(400)
            return {"elements": HOUSE}

        self.assertEqual(len(area_elements(BOX, read)), len(HOUSE))
        self.assertEqual(asked, ["map.json?bbox=0,0,2,2", "map.json?bbox=0,0,1.0,1.0", "map.json?bbox=1.0,0,2,1.0", "map.json?bbox=0,1.0,1.0,2", "map.json?bbox=1.0,1.0,2,2"])

    def test_a_drawn_relation_reaching_outside_is_completed(self):
        lake = {"type": "relation", "id": 5, "tags": {"natural": "water"}, "members": [{"type": "way", "ref": 77, "role": "outer"}]}
        route = {"type": "relation", "id": 6, "tags": {"route": "bus"}, "members": [{"type": "way", "ref": 78, "role": ""}]}
        answers = {"map.json?bbox=0,0,2,2": [lake, route], "relation/5/full.json": [lake, node(1, 0, 0), way(77, [1])]}
        found = area_elements(BOX, lambda path: {"elements": answers[path]})
        self.assertEqual(sorted(element["id"] for element in found), [1, 5, 6, 77])

    def test_parts_of_a_lake_that_lie_outside_are_not_drawn_twice(self):
        lake = {"type": "relation", "id": 5, "tags": {"natural": "water"}, "members": [{"type": "way", "ref": 77, "role": "outer"}, {"type": "way", "ref": 78, "role": "outer"}]}
        near, far = way(77, [1, 2], natural="shore"), way(78, [8, 9], natural="shore")
        points = [node(1, 1, 1), node(2, 1, 2), node(8, 8, 8), node(9, 9, 9)]
        answers = {"map.json?bbox=0,0,2,2": [lake, near, *points[:2]], "relation/5/full.json": [lake, near, far, *points]}
        found = drawn_elements(BOX, lambda path: {"elements": answers[path]})
        self.assertEqual([element["id"] for element in found], [77, 5])
        self.assertEqual(len(found[1]["members"][1]["geometry"]), 2)


if __name__ == "__main__":
    unittest.main()
