import unittest

import numpy as np

from wall_plane import WRONG_MISS_METERS, plane_of, read_wall, worst_miss

TILT = np.array([[0.02, 0.001, -9.0], [0.0004, -0.021, 16.0], [0.00005, 0.00002, 1.0]])


def seen(along, height):
    u, v, w = np.linalg.inv(TILT) @ [along, height, 1]
    return [float(u / w), float(v / w)]


def mark(along, height):
    return {"pixel": seen(along, height), "at": [along, height]}


CORNERS = [mark(0, 0), mark(0, 14), mark(30, 0), mark(30, 14)]


class WallPlaneTest(unittest.TestCase):
    def test_four_corners_place_every_other_pixel_of_the_wall(self):
        wall = {"name": "west", "marks": CORNERS, "read": {"window": [seen(12, 5), seen(14.5, 7.5)]}}
        found = read_wall(wall)["window"]
        np.testing.assert_allclose(found, [[12, 5], [14.5, 7.5]], atol=1e-6)

    def test_a_fifth_mark_tells_how_far_the_reading_can_be_off(self):
        self.assertLess(worst_miss([*CORNERS, mark(15, 14)]), 1e-6)
        wrong = {"pixel": seen(15, 14), "at": [16, 14]}
        self.assertGreater(worst_miss([*CORNERS, wrong]), WRONG_MISS_METERS)

    def test_four_marks_alone_cannot_be_checked(self):
        self.assertIsNone(worst_miss(CORNERS))

    def test_refuses_marks_on_one_line_and_too_few(self):
        with self.assertRaises(ValueError):
            plane_of(CORNERS[:3])
        with self.assertRaises(ValueError):
            plane_of([mark(x, 14) for x in (0, 10, 20, 30)])


if __name__ == "__main__":
    unittest.main()
