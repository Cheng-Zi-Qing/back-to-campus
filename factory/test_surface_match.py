import unittest

import numpy as np

from surface_match import compared, look_of


def wall(red: float, green: float, blue: float) -> np.ndarray:
    return np.full((80, 120, 3), [red, green, blue], dtype=float)


class SurfaceMatch(unittest.TestCase):
    def test_a_plain_wall_has_no_patches(self) -> None:
        self.assertAlmostEqual(look_of(wall(180, 170, 150)).patches, 0)

    def test_big_stains_count_as_patches_and_fine_grain_does_not(self) -> None:
        noise = np.random.default_rng(1).normal(0, 12, (80, 120, 1))
        stained = wall(180, 170, 150)
        stained[:, 40:80] *= 0.75
        self.assertGreater(look_of(stained).patches, 3 * look_of(wall(180, 170, 150) + noise).patches)

    def test_the_same_wall_in_other_light_is_the_same_material(self) -> None:
        self.assertEqual(compared(look_of(wall(180, 170, 150)), look_of(wall(126, 119, 105))), [])

    def test_names_what_is_different(self) -> None:
        stained = wall(180, 170, 150)
        stained[:, 40:80] *= 0.6
        self.assertIn("patches", compared(look_of(wall(180, 170, 150)), look_of(stained))[0])
        self.assertIn("warmer", compared(look_of(wall(170, 170, 170)), look_of(wall(190, 160, 120)))[0])


if __name__ == "__main__":
    unittest.main()
