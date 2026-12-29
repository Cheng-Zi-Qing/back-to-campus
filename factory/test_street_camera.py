import math
import unittest

from street_camera import Known, Sight, loose_sides, on_ground, on_wall, project, sights_in, stand

NORTH = Sight(heading=0, pitch=6, fov=60)
EAST = Sight(heading=80, pitch=10, fov=80)
EYE = (-198.0, -12.8, -266.5)
CORNERS = [(NORTH, (-215.0, -9.4, -290.0)), (NORTH, (-190.0, -4.7, -299.0)), (EAST, (-172.0, 5.2, -273.0)), (EAST, (-193.6, -14.5, -273.7))]


def marked(eye: tuple[float, float, float]) -> list[Known]:
    return [Known(sight=sight, pixel=project(eye, sight, place), at=place) for sight, place in CORNERS]


class StreetCameraTest(unittest.TestCase):
    def test_finds_the_camera_when_the_map_pin_is_two_metres_off(self) -> None:
        eye, misses = stand(marked(EYE), pin=(-196.5, -268.0))
        self.assertLess(math.dist(eye, EYE), 0.25)
        self.assertLess(max(misses), 8)

    def test_takes_the_size_of_the_screenshots_from_the_record(self) -> None:
        views = {"north": [0, 6, 60]}
        self.assertEqual(sights_in({"views": views})["north"].size, (1512, 781))
        narrow = sights_in({"views": views, "screen": [1310, 772]})["north"]
        self.assertEqual(narrow.size, (1310, 772))
        self.assertAlmostEqual(narrow.focal, 772 / 2 / math.tan(math.radians(30)))

    def test_reads_metres_along_a_wall_and_height(self) -> None:
        left, right = (-215.0, -290.0), (-190.0, -299.0)
        length = math.dist(left, right)
        spot = (left[0] + (right[0] - left[0]) * 10 / length, -6.8, left[1] + (right[1] - left[1]) * 10 / length)
        reading = on_wall(EYE, NORTH, (left, right), project(EYE, NORTH, spot))
        assert reading is not None
        self.assertAlmostEqual(reading[0], 10, places=3)
        self.assertAlmostEqual(reading[1], -6.8, places=3)

    def test_finds_where_a_thing_stands_on_the_ground(self) -> None:
        bench = (-205.0, -14.5, -285.0)
        spot = on_ground(EYE, NORTH, -14.5, project(EYE, NORTH, bench))
        assert spot is not None
        self.assertAlmostEqual(spot[0], bench[0], places=3)
        self.assertAlmostEqual(spot[1], bench[2], places=3)

    def test_says_nothing_about_ground_above_the_horizon(self) -> None:
        self.assertIsNone(on_ground(EYE, NORTH, -14.5, (756, 10)))

    def test_says_nothing_about_a_wall_behind_the_camera(self) -> None:
        self.assertIsNone(on_wall(EYE, NORTH, ((-190.0, -250.0), (-215.0, -250.0)), (756, 390)))

    def test_points_out_the_corner_that_was_marked_wrongly(self) -> None:
        points = marked(EYE)
        wrong = Known(sight=points[1].sight, pixel=(points[1].pixel[0] + 160, points[1].pixel[1]), at=points[1].at)
        _, misses = stand([points[0], wrong, *points[2:]], pin=(-196.5, -268.0))
        self.assertEqual(misses.index(max(misses)), 1)

    def test_warns_when_the_known_corners_cannot_fix_the_scale(self) -> None:
        def seen(*places: tuple[float, float, float]) -> list[Known]:
            return [Known(sight=NORTH, pixel=project(EYE, NORTH, place), at=place) for place in places]

        self.assertEqual(loose_sides(seen((-215.0, 0.0, -290.0), (-190.0, 0.0, -290.0), (-200.0, 0.0, -290.0))), ["height"])
        self.assertEqual(loose_sides(seen((-215.0, 0.0, -290.0), (-215.0, -9.0, -290.0), (-214.0, -4.0, -290.0))), ["width"])
        self.assertEqual(loose_sides(marked(EYE)), [])

    def test_refuses_too_few_corners(self) -> None:
        with self.assertRaises(ValueError):
            stand(marked(EYE)[:2], pin=(-196.5, -268.0))


if __name__ == "__main__":
    unittest.main()
