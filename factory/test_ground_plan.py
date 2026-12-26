import math
import unittest

import numpy as np

from ground_plan import Canvas, contours, edge_distances, encode_distance, even_verge, kerb_lines, line_field, ramp_points, ring_field, round_corners, see_through_canopy, without_grass_scraps, without_potholes

CANVAS = Canvas(west=-20.0, north=-20.0, width=40, depth=40)


def road(points, width=6.0, kind="tertiary"):
    return {"kind": kind, "width": width, "points": points, "bridge": False, "tunnel": False}


def at(field, x, z):
    return float(field[CANVAS.row(z), CANVAS.column(x)])


class GroundPlanTest(unittest.TestCase):
    def test_distance_is_zero_on_the_edge_and_positive_inside(self):
        field = line_field(CANVAS, [road([[0, -30], [0, 30]])])
        self.assertAlmostEqual(at(field, 0.25, 0.25), 2.75, places=2)
        self.assertAlmostEqual(at(field, 5.25, 0.25), -2.25, places=2)

    def test_ring_field_measures_from_the_nearest_side(self):
        field = ring_field(CANVAS, [[[-5, -5], [5, -5], [5, 5], [-5, 5]]])
        self.assertAlmostEqual(at(field, 3.25, 0.25), 1.75, places=2)
        self.assertLess(at(field, 7.25, 0.25), 0)

    def test_contour_follows_the_edge_with_the_road_always_on_the_same_side(self):
        field = line_field(CANVAS, [road([[0, -30], [0, 30]])])
        lines = contours(CANVAS, field)
        self.assertEqual(len(lines), 2)
        for line in lines:
            (x0, z0), (x1, z1) = line[0], line[-1]
            self.assertAlmostEqual(abs(x0), 3, places=2)
            road_x = x0 - (z1 - z0) / abs(z1 - z0)
            self.assertLess(abs(road_x), 3)

    def test_street_corners_are_rounded_but_straight_edges_stay(self):
        roads = [road([[-30, 0], [0, 0], [30, 0]]), road([[0, -30], [0, 0], [0, 30]])]
        rounded = round_corners(CANVAS, line_field(CANVAS, roads), roads)
        self.assertGreater(at(rounded, 3.75, 3.75), 0)
        self.assertLess(at(rounded, 9.25, 9.25), 0)
        self.assertAlmostEqual(at(rounded, 17.25, 2.25), 0.75, places=2)

    def test_a_road_split_into_two_pieces_gets_no_bulge(self):
        roads = [road([[-30, 0], [0, 0]]), road([[0, 0], [30, 0]])]
        rounded = round_corners(CANVAS, line_field(CANVAS, roads), roads)
        self.assertAlmostEqual(at(rounded, 0.25, 4.25), -1.25, places=2)

    def test_a_path_across_a_street_makes_a_ramp_on_each_side(self):
        field = line_field(CANVAS, [road([[0, -30], [0, 30]])])
        ramps = ramp_points(CANVAS, field, [road([[-10, 0], [10, 0]], width=2.5, kind="footway")])
        self.assertEqual(sorted(round(x) for x, _, _ in ramps), [-3, 3])

    def test_a_sidewalk_beside_the_street_makes_no_ramp(self):
        field = line_field(CANVAS, [road([[0, -30], [0, 30]])])
        self.assertEqual(ramp_points(CANVAS, field, [road([[5, -15], [5, 15]], width=2.5, kind="footway")]), [])

    def test_kerbs_stop_where_a_driveway_leaves(self):
        street, drive = road([[0, -30], [0, 30]]), road([[0, 0], [30, 0]], width=4, kind="service")
        kerbs = kerb_lines(CANVAS, line_field(CANVAS, [street, drive]), line_field(CANVAS, [street]))
        points = [p for line in kerbs for p in line]
        self.assertFalse(any(x > 4.5 for x, _ in points))
        east = [z for x, z in points if x > 0]
        self.assertFalse(any(abs(z) < 1.2 for z in east))

    def test_a_scrap_of_ground_left_inside_a_road_becomes_road(self):
        field = np.full((160, 160), 2.0, "f4")
        field[40:43, 40:43] = -0.5
        field[90:110, 90:110] = -2
        filled = without_potholes(CANVAS, field, [])
        self.assertGreater(filled[41, 41], 0)
        self.assertLess(filled[100, 100], 0)

    def test_a_small_planting_round_a_tree_stays(self):
        field = np.full((160, 160), 2.0, "f4")
        field[40:43, 40:43] = -0.5
        x, z = CANVAS.position(41, 41)
        self.assertLess(without_potholes(CANVAS, field, [{"x": x, "z": z}])[41, 41], 0)

    def test_a_bite_out_of_the_grass_beside_a_street_is_filled(self):
        paved = np.full((160, 160), -4.0, "f4")
        paved[70:78, 70:78] = 1
        self.assertLess(even_verge(paved).max(), 0)

    def test_ground_hidden_by_a_street_tree_is_what_lies_around_it(self):
        planted, canopy = np.zeros((60, 60), bool), np.zeros((60, 60), bool)
        planted[25:35, 25:35] = canopy[25:35, 25:35] = True
        self.assertFalse(see_through_canopy(planted, canopy).any())

    def test_the_inside_of_a_wood_stays_planted(self):
        canopy = np.zeros((120, 120), bool)
        canopy[10:110, 10:110] = True
        self.assertTrue(see_through_canopy(canopy, canopy)[60, 60])

    def test_encoding_keeps_the_edge_at_the_middle_value(self):
        encoded = encode_distance(np.array([-99.0, 0.0, 1.0, 99.0]))
        self.assertEqual([int(v) for v in encoded], [0, 128, 160, 255])


class GrassScraps(unittest.TestCase):
    canvas = Canvas(0, 0, 40, 40)

    def paved_around(self, *patches):
        paved = np.full(self.canvas.shape, 1.0)
        for rows, columns in patches:
            paved[rows, columns] = -1.0
        return paved

    def cleaned(self, paved, trees=()):
        return without_grass_scraps(self.canvas, paved, np.full(self.canvas.shape, -4.0), list(trees))

    def test_a_thin_scrap_of_grass_in_the_paving_goes(self):
        paved = self.paved_around((slice(20, 22), slice(10, 24)))
        self.assertTrue((self.cleaned(paved) > 0).all())

    def test_a_lawn_a_long_verge_and_a_tree_pit_stay(self):
        lawn, verge = (slice(4, 16), slice(4, 30)), (slice(30, 32), slice(2, 78))
        paved = self.paved_around(lawn, verge)
        np.testing.assert_array_equal(self.cleaned(paved), paved)
        pit = self.paved_around((slice(20, 23), slice(20, 23)))
        np.testing.assert_array_equal(self.cleaned(pit, [{"x": 10.6, "z": 10.6}]), pit)


class EdgeDistances(unittest.TestCase):
    def test_both_sides_are_measured_to_the_edge(self):
        inside, outside = edge_distances(np.array([[True, True, False, False, False]]))
        np.testing.assert_array_equal(inside, [[2, 1, 0, 0, 0]])
        np.testing.assert_array_equal(outside, [[0, 0, 1, 2, 3]])


if __name__ == "__main__":
    unittest.main()
