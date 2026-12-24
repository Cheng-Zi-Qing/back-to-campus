import unittest

import numpy as np

from tree_shapes import compare, crown_edges, with_crown_bases


class TreeShapes(unittest.TestCase):
    def test_a_street_tree_has_a_bare_trunk_below_its_crown(self):
        crown = np.linspace(3.5, 7, 200)
        bottom, top = crown_edges(np.r_[0.2, 0.4, crown])
        self.assertAlmostEqual(bottom, 3.7, delta=0.2)
        self.assertAlmostEqual(top, 6.9, delta=0.2)

    def test_a_tree_the_laser_hardly_met_is_left_out(self):
        self.assertIsNone(crown_edges(np.linspace(3, 7, 10)))

    def test_a_tree_keeps_the_crown_base_the_laser_measured(self):
        leaves = np.c_[np.zeros(100), np.linspace(3.5, 7, 100), np.zeros(100), np.ones(100)]
        trees = [{"x": 0, "z": 0, "height": 7, "crownRadius": 3}, {"x": 40, "z": 0, "height": 5, "crownRadius": 2}]
        street, unseen = with_crown_bases(trees, np.r_[leaves, [[0.2, 0, 0, 2]]])
        self.assertAlmostEqual(street["crownBase"], 3.7, delta=0.2)
        self.assertNotIn("crownBase", unseen)

    def test_heights_are_counted_from_the_ground_under_the_tree(self):
        leaves = np.c_[np.zeros(100), np.linspace(-7, -3, 100), np.zeros(100), np.ones(100)]
        cloud = np.r_[leaves, [[0.2, -10, 0, 2]]]
        [only] = compare([{"x": 0, "z": 0, "bottom": 1, "top": 7}], cloud, [2])
        self.assertAlmostEqual(only["scanTop"], 6.9, delta=0.2)


if __name__ == "__main__":
    unittest.main()
