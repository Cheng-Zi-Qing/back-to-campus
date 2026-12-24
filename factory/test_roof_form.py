import math
import unittest

import numpy as np

from describe_buildings import roof_form_of
from roof_form import roof_form

LENGTH, WIDTH, PITCH = 16, 10, 0.6


def house(turn, height):
    cosine, sine = math.cos(turn), math.sin(turn)
    ring = [[a * cosine - c * sine, a * sine + c * cosine] for a, c in ((-LENGTH / 2, -WIDTH / 2), (LENGTH / 2, -WIDTH / 2), (LENGTH / 2, WIDTH / 2), (-LENGTH / 2, WIDTH / 2))]
    local = lambda x, z: (x * cosine + z * sine, z * cosine - x * sine)
    inside = lambda x, z: (np.abs(local(x, z)[0]) < LENGTH / 2) & (np.abs(local(x, z)[1]) < WIDTH / 2)
    return roof_form(ring, inside, lambda x, z: height(*local(x, z))), (cosine, sine)


class RoofFormTest(unittest.TestCase):
    def assert_ridge(self, form, direction):
        self.assertAlmostEqual(abs(form["ridge"][0] * direction[0] + form["ridge"][1] * direction[1]), 1, places=2)

    def test_roofs_are_told_apart_in_every_direction(self):
        for turn in np.linspace(0, 3.1, 9):
            gable, (cosine, sine) = house(turn, lambda a, c: 9 - np.abs(c) * PITCH)
            across, _ = house(turn, lambda a, c: 9 - np.abs(a) * PITCH)
            hip, _ = house(turn, lambda a, c: 9 - np.maximum(np.abs(c), np.abs(a) - (LENGTH - WIDTH) / 2) * PITCH)
            self.assertEqual([gable["isHipped"], across["isHipped"], hip["isHipped"]], [False, False, True])
            self.assert_ridge(gable, (cosine, sine))
            self.assert_ridge(across, (-sine, cosine))
            self.assert_ridge(hip, (cosine, sine))

    def test_a_porch_at_one_end_does_not_make_a_gable_look_hipped(self):
        form, direction = house(0.4, lambda a, c: np.where(a > LENGTH / 2 - 2.5, 3.0, 9 - np.abs(c) * PITCH))
        self.assertFalse(form["isHipped"])
        self.assert_ridge(form, direction)

    def test_a_flat_roof_is_a_plain_gable(self):
        self.assertFalse(house(0, lambda a, c: np.full(a.shape, 6.0))[0]["isHipped"])

    def test_a_photograph_overrules_the_measurement(self):
        measured = {"ridge": [1, 0], "isHipped": False}
        self.assertEqual(roof_form_of("Hill House", measured, {"looks": {"Hill House": {"roof": "hip"}}}), {"ridge": [1, 0], "isHipped": True})
        self.assertEqual(roof_form_of("Hill House", {**measured, "isHipped": True}, {"looks": {"Hill House": {"roof": "gable"}}}), measured)
        self.assertEqual(roof_form_of("Hill House", measured, {}), measured)


if __name__ == "__main__":
    unittest.main()
