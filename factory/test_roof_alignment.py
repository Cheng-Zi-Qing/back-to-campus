import unittest

import numpy as np
from roof_alignment import moved_elements, shifts_of
from geo import LocalFrame

FRAME = LocalFrame({"latitude": 41.66, "longitude": -91.53})
SHAPE, ORIGIN = (80, 100), (0, 0)


def way(identity, corners, nodes, **tags):
    points = [FRAME.geographic(x, z) for x, z in corners]
    return {"type": "way", "id": identity, "tags": tags, "nodes": nodes, "geometry": [{"lon": lon, "lat": lat} for lon, lat in points]}


def hall(identity, left, right, nodes):
    return way(identity, [(left, 20), (right, 20), (right, 40), (left, 40), (left, 20)], [*nodes, nodes[0]], building="university")


def roof(*blocks):
    seen = np.zeros(SHAPE, bool)
    for left, top, right, bottom in blocks:
        seen[top:bottom, left:right] = True
    return seen


class ShiftsTest(unittest.TestCase):
    def test_a_hall_drawn_beside_its_roof_moves_onto_it(self):
        self.assertEqual(shifts_of([hall(1, 20, 50, [1, 2, 3, 4])], FRAME, (roof((22, 19, 52, 39)), ORIGIN), fixed=set()), {1: (2, -1)})

    def test_a_hall_that_is_right_stays(self):
        self.assertEqual(shifts_of([hall(1, 20, 50, [1, 2, 3, 4])], FRAME, (roof((20, 20, 50, 40)), ORIGIN), fixed=set()), {})

    def test_a_hall_modelled_by_hand_and_whatever_is_joined_to_it_stay(self):
        joined = [hall(1, 20, 50, [1, 2, 3, 4]), hall(2, 50, 70, [2, 5, 6, 3])]
        self.assertEqual(shifts_of(joined, FRAME, (roof((22, 20, 72, 40)), ORIGIN), fixed={2}), {})

    def test_joined_halls_move_together(self):
        joined = [hall(1, 20, 50, [1, 2, 3, 4]), hall(2, 50, 70, [2, 5, 6, 3])]
        self.assertEqual(shifts_of(joined, FRAME, (roof((22, 20, 72, 40)), ORIGIN), fixed=set()), {1: (2, 0), 2: (2, 0)})

    def test_a_far_away_roof_is_another_building_not_a_mistake(self):
        self.assertEqual(shifts_of([hall(1, 20, 50, [1, 2, 3, 4])], FRAME, (roof((26, 20, 56, 40)), ORIGIN), fixed=set()), {})

    def test_a_hall_never_moves_into_its_neighbour(self):
        close = [hall(1, 20, 50, [1, 2, 3, 4]), hall(2, 51, 70, [5, 6, 7, 8])]
        self.assertNotIn(1, shifts_of(close, FRAME, (roof((23, 20, 51, 40), (51, 20, 70, 40)), ORIGIN), fixed=set()))


class MovedTest(unittest.TestCase):
    def test_the_door_and_the_end_of_the_walk_go_with_the_hall(self):
        walk = way(9, [(30, 60), (30, 40)], [8, 7], highway="footway")
        lon, lat = FRAME.geographic(30, 40)
        door = {"type": "node", "id": 7, "lon": lon, "lat": lat, "tags": {"entrance": "yes"}}
        building = way(1, [(20, 20), (50, 20), (50, 40), (30, 40), (20, 40), (20, 20)], [1, 2, 3, 7, 4, 1], building="university")
        placed = moved_elements([building, walk, door], {1: (2, -1)}, FRAME)
        spots = lambda element: [tuple(np.round(FRAME.local(p["lon"], p["lat"]), 2)) for p in element["geometry"]]
        self.assertEqual(spots(placed[0])[0], (22, 19))
        self.assertEqual(spots(placed[1]), [(30, 60), (32, 39)])
        self.assertEqual(tuple(np.round(FRAME.local(placed[2]["lon"], placed[2]["lat"]), 2)), (32, 39))


if __name__ == "__main__":
    unittest.main()
