import unittest

import numpy as np

from road_surfaces import seen_surface, with_seen_surfaces

LOOK = {"concreteFrom": 67}
CONCRETE, DAPPLED, SHADE = (191, 181, 164), (145, 139, 128), (74, 82, 93)


def street(surface, name="Long Street", **others):
    return {"kind": "secondary", "name": name, "surface": surface, "bridge": False, "tunnel": False, "points": [[0, 10], [100, 10]], **others}


def ground(color):
    return np.full((40, 220, 3), color, "u1")


class SeenSurface(unittest.TestCase):
    def test_pale_sunlit_paving_is_concrete(self):
        self.assertEqual(seen_surface(np.full((50, 3), CONCRETE), LOOK), "concrete")

    def test_dark_paving_proves_nothing_because_tree_shade_darkens_concrete_too(self):
        self.assertIsNone(seen_surface(np.full((50, 3), DAPPLED), LOOK))
        self.assertIsNone(seen_surface(np.full((50, 3), SHADE), LOOK))

    def test_judges_only_the_sunlit_part(self):
        self.assertEqual(seen_surface(np.array([SHADE] * 200 + [CONCRETE] * 40), LOOK), "concrete")
        self.assertIsNone(seen_surface(np.array([SHADE] * 200 + [CONCRETE] * 5), LOOK))


class WithSeenSurfaces(unittest.TestCase):
    def surfaces(self, lines, color, held=frozenset()):
        return [line["surface"] for line in with_seen_surfaces(lines, range(len(lines)), ground(color), {"look": LOOK, "corner": (0, 0), "per_meter": 2, "held": held})]

    def test_the_aerial_overrules_the_public_map(self):
        self.assertEqual(self.surfaces([street("asphalt"), street("concrete")], CONCRETE), ["concrete", "concrete"])

    def test_a_surface_checked_in_street_view_stays(self):
        self.assertEqual(self.surfaces([street("asphalt")], CONCRETE, held={0}), ["asphalt"])

    def test_leaves_bridges_paths_and_shaded_streets_alone(self):
        lines = [street("asphalt", bridge=True), street("asphalt", kind="footway")]
        self.assertEqual(self.surfaces(lines, CONCRETE), ["asphalt", "asphalt"])
        self.assertEqual(self.surfaces([street("asphalt")], SHADE), ["asphalt"])

    def test_keeps_the_finer_name_of_concrete_and_every_brick_street(self):
        names = ["concrete:plates", "bricks", "brick", "paving_stones", "sett"]
        self.assertEqual(self.surfaces([street(name) for name in names], CONCRETE), names)

    def test_does_not_change_its_input(self):
        line = street("asphalt")
        self.surfaces([line], CONCRETE)
        self.assertEqual(line["surface"], "asphalt")


if __name__ == "__main__":
    unittest.main()
