import unittest

import numpy as np
from photo_points import solve_from_points
from photo_pose import Pose, on_plane, project

CAMERA = Pose(eye=(141.5, 0.3, -121.3), turn=(0.78, 0.086, 0.019), focal=2995.0, size=(4032, 3024))
PLACES = [(113.3, 17.9, -147.6), (113.5, 17.9, -181.2), (113.5, 17.9, -189.7), (113.6, 17.9, -200.7), (114.1, 17.9, -234.5), (113.1, 12.1, -147.8), (113.4, 12.1, -200.9)]


def seen(place: tuple[float, float, float]) -> dict[str, list[float]]:
    return {"at": list(place), "pixel": [float(value) for value in project(CAMERA, np.array(place))]}


class PhotoPointsTest(unittest.TestCase):
    def test_finds_the_camera_and_measures_a_new_spot(self) -> None:
        pose, misses = solve_from_points([seen(place) for place in PLACES], CAMERA.size)
        self.assertLess(max(misses), 0.5)
        self.assertLess(np.linalg.norm(np.array(pose.eye) - np.array(CAMERA.eye)), 0.05)
        door = (112.5, 2.6, -198.5)
        measured = on_plane(pose, seen(door)["pixel"], axis="x", at=door[0])
        self.assertLess(np.linalg.norm(measured - np.array(door)), 0.05)

    def test_points_out_a_wrongly_marked_point(self) -> None:
        points = [seen(place) for place in PLACES]
        points[2]["pixel"][0] += 90
        _, misses = solve_from_points(points, CAMERA.size)
        self.assertEqual(int(np.argmax(misses)), 2)

    def test_refuses_too_few_points(self) -> None:
        with self.assertRaises(ValueError):
            solve_from_points([seen(place) for place in PLACES[:4]], CAMERA.size)


if __name__ == "__main__":
    unittest.main()
