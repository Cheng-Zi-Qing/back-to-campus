import unittest

import numpy as np
from ground_kinds import YARD_ASPHALT, YARD_CONCRETE, ground_faults, lone_scraps, reached_on_foot, read_kinds, slab_grounds
from ground_plan import Canvas

CANVAS = Canvas(0, 0, 60, 60)


def line(kind, points, width=4):
    return {"kind": kind, "points": points, "width": width, "bridge": False, "tunnel": False}


class SlabGroundsTest(unittest.TestCase):
    def test_slabs_belong_on_walks_plazas_and_beside_streets(self):
        ring = [[40, 40], [55, 40], [55, 55], [40, 55], [40, 40]]
        belongs = slab_grounds(CANVAS, [line("footway", [[0, 10], [60, 10]], 2), line("residential", [[5, 0], [5, 60]]), line("pedestrian", ring)], [])
        at = lambda x, z: bool(belongs[CANVAS.row(z), CANVAS.column(x)])
        self.assertTrue(at(30, 10))
        self.assertTrue(at(47, 47))
        self.assertTrue(at(10, 30))
        self.assertFalse(at(25, 30))

    def test_a_drive_calls_for_no_slabs(self):
        self.assertFalse(slab_grounds(CANVAS, [line("service", [[30, 0], [30, 60]])], []).any())


class ReadKindsTest(unittest.TestCase):
    def test_tells_road_slabs_and_yards_apart(self):
        cover = np.zeros((1, 5, 3), "u1")
        cover[0, 0, 1], cover[0, 1:4, 0] = 255, 255
        surfaces = np.full((1, 5, 3), 61, "u1")
        surfaces[0, 2, 0], surfaces[0, 3, 0] = YARD_ASPHALT, YARD_CONCRETE
        kinds = read_kinds(cover, surfaces, np.zeros((1, 5), bool))
        self.assertEqual(kinds["road"][0].tolist(), [True, False, False, False, False])
        self.assertEqual(kinds["slabs"][0].tolist(), [False, True, False, False, False])
        self.assertEqual(kinds["yard"][0].tolist(), [False, False, True, True, False])
        self.assertEqual(kinds["hard"][0].tolist(), [True, True, True, True, False])


class ReachedOnFootTest(unittest.TestCase):
    def test_a_strip_between_walk_and_hall_is_walk_and_a_court_with_a_drive_is_not(self):
        layer = lambda top, bottom: np.repeat((np.arange(40) >= top) & (np.arange(40) < bottom), 40).reshape(40, 40)
        strip, walk, nothing = layer(10, 16), layer(0, 10), np.zeros((40, 40), bool)
        self.assertTrue(reached_on_foot(strip, {"slabs": walk, "road": nothing, "grass": nothing})[strip].all())
        self.assertFalse(reached_on_foot(strip, {"slabs": walk, "road": layer(16, 40), "grass": nothing}).any())
        self.assertFalse(reached_on_foot(strip, {"slabs": walk, "road": nothing, "grass": layer(16, 40)}).any())


class ScrapsTest(unittest.TestCase):
    def test_counts_only_small_pieces(self):
        hard = np.zeros((60, 60), bool)
        hard[0:4, 0:4] = hard[20:50, 20:50] = True
        self.assertEqual(lone_scraps(hard), [(4.0, 0, 0)])


class GroundFaultsTest(unittest.TestCase):
    def test_reports_stray_slabs_and_scraps(self):
        self.assertEqual(ground_faults(0.02, 10), [])
        self.assertIn("29% of the slabs", ground_faults(0.29, 10)[0])
        self.assertIn("5000 scraps", ground_faults(0.02, 5000)[0])


if __name__ == "__main__":
    unittest.main()
