import unittest

import numpy as np

from ring_fit import is_within
from roof_boxes import find_roof_boxes, within_walls, without_next_door, without_cars


def deck(size=40, level=10.0):
    inside = np.zeros((size + 4, size + 4), bool)
    inside[2:-2, 2:-2] = True
    return inside, np.where(inside, level, 0.0)


class RoofBoxes(unittest.TestCase):
    def test_a_machine_room_becomes_one_box_with_four_corners(self):
        inside, heights = deck()
        heights[10:15, 12:20] = 12.5
        boxes, calm = find_roof_boxes(heights, inside, 10.0, direction=(1, 0))
        self.assertEqual([(box["ring"], box["base"], box["top"]) for box in boxes], [([(12, 10), (20, 10), (20, 15), (12, 15)], 10.0, 12.5)])
        self.assertTrue((calm[inside] == 10).all())

    def test_a_mast_is_removed_and_not_drawn(self):
        inside, heights = deck()
        heights[20, 20] = 18
        boxes, calm = find_roof_boxes(heights, inside, 10.0, direction=(1, 0))
        self.assertEqual(boxes, [])
        self.assertEqual(calm.max(), 10)

    def test_a_tall_thin_thing_on_the_roof_is_not_a_room(self):
        inside, heights = deck()
        heights[18:22, 18:22] = 19
        self.assertEqual(find_roof_boxes(heights, inside, 10.0, direction=(1, 0))[0], [])

    def test_a_gentle_slope_stays_as_it_was_measured(self):
        inside, heights = deck()
        slope = np.where(inside, 10 + 0.1 * np.arange(heights.shape[1]), 0)
        boxes, calm = find_roof_boxes(slope, inside, 10.0, direction=(1, 0))
        self.assertEqual(boxes, [])
        np.testing.assert_array_equal(calm[inside], slope[inside])


class BoxesAtTheEdge(unittest.TestCase):
    def test_a_box_in_a_slanting_corner_never_hangs_over_the_wall(self):
        rows, columns = np.indices((44, 44))
        inside = (rows + columns > 30) & (rows > 1) & (columns > 1) & (rows < 42) & (columns < 42)
        heights = np.where(inside, 10.0, 0.0)
        heights[(rows + columns < 44) & (rows < 24) & (columns < 24) & inside] = 13
        boxes, _ = find_roof_boxes(heights, inside, 10.0, direction=(1, 0))
        self.assertEqual(len(boxes), 1)
        ring = boxes[0]["ring"]
        for (ax, az), (bx, bz) in zip(ring, [*ring[1:], ring[0]]):
            for share in np.linspace(0, 1, 40):
                x, z = ax + (bx - ax) * share, az + (bz - az) * share
                self.assertGreaterEqual(x + z, 31.5)


    def test_a_room_flush_with_the_wall_steps_back_from_it(self):
        inside, heights = deck()
        heights[2:9, 12:20] = 13
        boxes, _ = find_roof_boxes(heights, inside, 10.0, direction=(1, 0))
        self.assertGreaterEqual(min(z for _, z in boxes[0]["ring"]), 2.9)


HOUSE = [(0, 0), (20, 0), (20, 8), (16, 12), (0, 12)]


class WithinWalls(unittest.TestCase):
    def test_a_room_with_one_corner_beyond_a_slanting_wall_shrinks_until_it_stands_on_the_roof(self):
        room = [(10, 2), (18, 2), (18, 11), (10, 11)]
        placed = within_walls(room, HOUSE)
        self.assertEqual(len(placed), 4)
        for (ax, az), (bx, bz) in zip(placed, [*placed[1:], placed[0]]):
            for share in np.linspace(0, 1, 30):
                self.assertTrue(is_within((ax + (bx - ax) * share, az + (bz - az) * share), HOUSE))
        self.assertGreater(abs(placed[1][0] - placed[0][0]), 6)

    def test_a_room_inside_the_walls_stays_as_it_is(self):
        room = [(3, 2), (9, 2), (9, 8), (3, 8)]
        self.assertEqual(within_walls(room, HOUSE), room)


class NextDoor(unittest.TestCase):
    def test_a_strip_of_the_taller_hall_next_door_is_taken_off(self):
        inside, heights = deck()
        around = np.where(inside, heights, np.nan)
        around[-2:, :] = 21
        heights[-6:-2, 2:-2] = 21
        self.assertTrue((without_next_door(heights, inside, around, 10.0)[inside] == 10).all())

    def test_a_tall_wing_of_the_building_itself_stays(self):
        inside, heights = deck()
        heights[-6:-2, 2:-2] = 21
        around = np.where(inside, heights, np.nan)
        around[-2:, :] = 6
        self.assertEqual(without_next_door(heights, inside, around, 10.0)[-4, 10], 21)

    def test_a_deep_wing_against_an_equal_neighbour_stays(self):
        inside, heights = deck()
        heights[-20:-2, 2:-2] = 21
        around = np.where(inside, heights, np.nan)
        around[-2:, :] = 21
        self.assertEqual(without_next_door(heights, inside, around, 10.0)[-4, 10], 21)

    def test_a_parked_car_is_no_room_on_a_parking_deck_but_a_stair_head_is(self):
        car, stair = {"ring": [], "base": 10.0, "top": 11.5}, {"ring": [], "base": 10.0, "top": 13.0}
        self.assertEqual(without_cars([car, stair], "ramp"), [stair])
        self.assertEqual(without_cars([car, stair], "campus"), [car, stair])


if __name__ == "__main__":
    unittest.main()
