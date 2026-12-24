import math
import unittest

import numpy as np

from photo_pose import Pose, on_plane, project, solve_pose

SIZE = (3000, 4000)
FOCAL = 9000.0
TRUE = Pose(eye=(31.0, 1.7, 40.0), turn=(math.radians(44), math.radians(12), math.radians(0.8)), focal=FOCAL, size=SIZE)


def seen(x: float, y: float, z: float) -> list[float]:
    return [float(value) for value in project(TRUE, np.array([x, y, z]))]


class PhotoPoseTest(unittest.TestCase):
    def test_a_point_projected_and_traced_back_returns_to_itself(self) -> None:
        pixel = seen(-4.0, 9.0, 0.0)
        np.testing.assert_allclose(on_plane(TRUE, pixel, axis="z", at=0.0), (-4.0, 9.0, 0.0), atol=1e-6)

    def test_pose_is_recovered_from_lines_of_known_and_unknown_height(self) -> None:
        reference = {
            "size": SIZE,
            "focal": FOCAL,
            "levels": [
                {"height": height, "front": [seen(x, true, 0.0) for x in (0.0, -3.0, -8.0)], "side": [seen(0.0, true, z) for z in (0.0, -2.0, -4.0)]}
                for height, true in ((4.767, 4.767), (4.334, 4.334), (3.901, 3.901), (None, 13.1))
            ],
            "corner": [seen(0.0, y, 0.0) for y in (4.0, 8.0, 13.0)],
        }
        pose, error = solve_pose(reference)
        self.assertLess(error, 0.05)
        np.testing.assert_allclose(pose.eye, TRUE.eye, atol=0.05)
        np.testing.assert_allclose(pose.turn, TRUE.turn, atol=1e-3)


if __name__ == "__main__":
    unittest.main()
