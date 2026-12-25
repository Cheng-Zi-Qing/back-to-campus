import unittest

import numpy as np
from abutments import LONGEST, level_approaches

CORNER = (0, 0)


def bridge(points, **values):
    return {"width": 4, "bridge": True, "points": points, **values}


def narrow_dam():
    ground = np.full((40, 80), -2.5)
    ground[19:21, 40:] = 0.0
    return ground


class Abutments(unittest.TestCase):
    def test_a_narrow_approach_is_as_wide_as_the_bridge(self):
        ground = level_approaches(narrow_dam(), [bridge([(10, 20), (40, 20)])], CORNER)
        self.assertGreater(ground[18:22, 41:50].min(), -0.3)

    def test_the_valley_under_the_bridge_and_the_far_road_stay(self):
        before = narrow_dam()
        after = level_approaches(before, [bridge([(10, 20), (40, 20)])], CORNER)
        np.testing.assert_array_equal(after[:, :38], before[:, :38])
        np.testing.assert_array_equal(after[:, 40 + LONGEST + 4:], before[:, 40 + LONGEST + 4:])

    def test_ground_is_never_lowered(self):
        before = narrow_dam()
        before[17, 45] = 3.0
        self.assertTrue((level_approaches(before, [bridge([(10, 20), (40, 20)])], CORNER) >= before).all())

    def test_a_line_that_is_no_bridge_changes_nothing(self):
        before = narrow_dam()
        np.testing.assert_array_equal(level_approaches(before, [bridge([(10, 20), (40, 20)], bridge=False)], CORNER), before)


if __name__ == "__main__":
    unittest.main()
