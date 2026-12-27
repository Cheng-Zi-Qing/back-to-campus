import math
import unittest
from dataclasses import replace

import numpy as np

from free_camera import FreeCamera, Outline, Point, eye_note, on_round, lay_flat, outline_pixel, pixels_of_film_lens, project, solve, suspect
from street_camera import ground_spot, wall_spot

SIZE = (1500, 1000)
TRUTH = FreeCamera(eye=(-163.9, -3.8, -1105.9), heading=228, pitch=9, roll=1.2, focal=1150, size=SIZE)
CORNERS = [(-202.0, -8.1, -1080.0), (-195.0, 11.4, -1077.7), (-190.0, -8.1, -1090.0), (-205.5, 17.4, -1099.5), (-190.0, -4.0, -1072.0)]
TOWER = ((-201.0, -1068.65), 11.3)


def points(places=CORNERS) -> list[Point]:
    return [Point(pixel=project(TRUTH, place), at=place) for place in places]


class FreeCameraTest(unittest.TestCase):
    def test_finds_place_direction_and_lens_of_a_photo_nobody_knows_anything_about(self) -> None:
        camera, misses = solve(points(), size=SIZE, pin=(-150, 0, -1115))
        self.assertLess(math.dist(camera.eye, TRUTH.eye), 0.3)
        self.assertLess(abs(camera.focal - TRUTH.focal), 15)
        self.assertLess(max(misses), 1)

    def test_a_roughly_known_lens_makes_three_corners_enough(self) -> None:
        camera, _ = solve(points(CORNERS[:3]), size=SIZE, pin=(-150, 0, -1115), focal=TRUTH.focal * 1.01)
        self.assertLess(math.dist(camera.eye, TRUTH.eye), 1.5)
        self.assertLess(abs(camera.focal / TRUTH.focal - 1), 0.02)

    def test_a_mark_may_give_only_one_of_its_two_numbers(self) -> None:
        marks = [*points(CORNERS[:3]), Point(pixel=(project(TRUTH, CORNERS[3])[0], None), at=CORNERS[3])]
        camera, misses = solve(marks, size=SIZE, pin=(-150, 0, -1115))
        self.assertLess(math.dist(camera.eye, TRUTH.eye), 0.5)
        self.assertEqual(len(misses), 4)

    def test_finds_the_camera_of_a_photo_an_architect_has_straightened(self) -> None:
        straightened = replace(TRUTH, pitch=0, roll=0, shift=(40, 310))
        places = [*CORNERS, (-215.0, 13.4, -1080.0), (-183.0, -8.1, -1079.0), (-198.0, 5.0, -1062.0)]
        marks = [Point(pixel=project(straightened, place), at=place) for place in places]
        camera, misses = solve(marks, size=SIZE, pin=(-150, 0, -1115), is_shifted=True)
        self.assertLess(math.dist(camera.eye, straightened.eye), 0.6)
        self.assertLess(max(misses), 2)
        seen = wall_spot(camera.eye, camera.ray(project(straightened, (-200.0, 6.0, -1080.0))), ((-202.0, -1080.0), (-190.0, -1080.0)))
        self.assertLess(math.dist(seen, (2.0, 6.0)), 0.1)

    def test_a_straightened_photo_needs_more_marks(self) -> None:
        with self.assertRaisesRegex(ValueError, "9 are needed"):
            solve(points(CORNERS[:4]), size=SIZE, pin=(-150, 0, -1115), is_shifted=True)

    def test_doubts_a_photographer_who_floats(self) -> None:
        self.assertEqual(eye_note((0, -5.7, 0), None), "")
        self.assertEqual(eye_note((0, -5.7, 0), -7.3), "")
        self.assertIn("3.5 m above", eye_note((0, -3.8, 0), -7.3))

    def test_turns_the_film_lens_into_pixels_by_the_diagonal(self) -> None:
        self.assertAlmostEqual(pixels_of_film_lens(43.27, (4000, 3000)), 5000, delta=1)

    def test_the_two_edges_of_a_round_tower_count_as_marks(self) -> None:
        center, radius = TOWER
        edges = [Outline(across=outline_pixel(TRUTH, Outline(0, center, radius, 12.8, side)), center=center, radius=radius, height=12.8, side=side) for side in ("left", "right")]
        self.assertLess(edges[0].across, edges[1].across)
        camera, misses = solve([*points(CORNERS[:3]), *edges], size=SIZE, pin=(-150, 0, -1115))
        self.assertLess(math.dist(camera.eye, TRUTH.eye), 0.5)
        self.assertEqual(len(misses), 5)

    def test_refuses_fewer_marks_than_there_are_unknowns(self) -> None:
        with self.assertRaisesRegex(ValueError, "marks"):
            solve(points(CORNERS[:3]), size=SIZE, pin=(-150, 0, -1115))

    def test_names_the_wrong_mark_even_when_another_one_misses_more(self) -> None:
        marks = points([*CORNERS, (-215.0, 13.4, -1080.0), (-183.0, -8.1, -1079.0)])
        marks[2] = Point(pixel=(marks[2].pixel[0] + 200, marks[2].pixel[1]), at=marks[2].at)
        self.assertEqual(suspect(marks, size=SIZE, pin=(-150, 0, -1115)), 2)

    def test_names_nobody_when_too_few_marks_are_left_to_tell(self) -> None:
        self.assertIsNone(suspect(points(CORNERS[:4]), size=SIZE, pin=(-150, 0, -1115)))

    def test_reads_ground_walls_and_round_walls(self) -> None:
        spot = ground_spot(TRUTH.eye, TRUTH.ray(project(TRUTH, (-190, -8.1, -1080))), -8.1)
        np.testing.assert_allclose(spot, (-190, -1080), atol=1e-6)
        reading = wall_spot(TRUTH.eye, TRUTH.ray(project(TRUTH, (-200, 3, -1080))), ((-190, -1080), (-210, -1080)))
        np.testing.assert_allclose(reading, (10, 3), atol=1e-6)
        center, radius = TOWER
        front = math.radians(-45)
        place = (center[0] + radius * math.cos(front), 5.0, center[1] + radius * math.sin(front))
        np.testing.assert_allclose(on_round(TRUTH, project(TRUTH, place), TOWER), (-45, 5), atol=1e-6)
        self.assertIsNone(on_round(TRUTH, (0, 990), TOWER))

    def test_lays_the_picture_flat_and_pulls_it_onto_the_anchors(self) -> None:
        drone = FreeCamera(eye=(0, 40, 40), heading=0, pitch=-45, roll=0, focal=1000, size=SIZE)
        picture = np.zeros((SIZE[1], SIZE[0], 3), np.uint8)
        across, down = (round(value) for value in project(drone, (3, 0, -2)))
        picture[down - 6 : down + 7, across - 6 : across + 7] = 255
        box = (-10, -10, 10, 10)
        def middle(flat): return np.argwhere(flat[:, :, 0] > 128).mean(axis=0) / 10 - 10
        np.testing.assert_allclose(middle(lay_flat(picture, drone, box=box, level=0, per_meter=10)), (-2, 3), atol=0.2)
        anchors = [(project(drone, (x, 0, z)), (x + 1, z)) for x, z in ((3, -2), (-8, -8), (8, -8), (-8, 8), (8, 8))]
        np.testing.assert_allclose(middle(lay_flat(picture, drone, box=box, level=0, per_meter=10, anchors=anchors)), (-2, 4), atol=0.2)


if __name__ == "__main__":
    unittest.main()
