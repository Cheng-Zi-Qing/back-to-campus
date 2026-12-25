import unittest

from gates import find_gates

HALL = {"type": "campus", "ring": [(0, 0), (40, 0), (40, 20), (0, 20)], "isLandmark": False, "isOpenRoof": False}
DRIVE = {"kind": "service", "bridge": False, "tunnel": False, "width": 5}


def gates(points, **changes):
    return find_gates({**HALL, **changes}, [{**DRIVE, "points": points}])


class Gates(unittest.TestCase):
    def test_a_driveway_that_ends_at_a_wall_gets_a_gate_there(self):
        self.assertEqual(gates([(20, -30), (20, -0.5)]), [[20.0, 0.0]])

    def test_an_entrance_seen_in_street_view_gets_a_gate_without_any_driveway(self):
        self.assertEqual(find_gates({**HALL, "type": "ramp", "knownGates": [[10.4, -0.8]]}, []), [[10.4, 0.0]])

    def test_an_entrance_noted_far_from_the_wall_is_refused(self):
        with self.assertRaisesRegex(ValueError, "knownGates"):
            find_gates({**HALL, "type": "ramp", "knownGates": [[10, -9]]}, [])

    def test_a_driveway_to_an_entrance_already_noted_adds_no_second_gate(self):
        self.assertEqual(gates([(20, -30), (20, -0.5)], knownGates=[[18, 0]]), [[18.0, 0.0]])

    def test_a_driveway_that_runs_along_the_wall_gets_none(self):
        self.assertEqual(gates([(5, -1), (20, -1)]), [])

    def test_a_driveway_that_stops_short_gets_none(self):
        self.assertEqual(gates([(20, -30), (20, -6)]), [])

    def test_a_driveway_through_a_parking_ramp_gets_a_gate_at_each_wall(self):
        self.assertEqual(sorted(gates([(20, -30), (20, 50)], type="ramp")), [[20.0, 0.0], [20.0, 20.0]])

    def test_a_driveway_through_any_other_building_is_a_drawing_error_and_gets_none(self):
        self.assertEqual(gates([(20, -30), (20, 50)]), [])

    def test_two_driveways_to_one_door_share_a_gate(self):
        lines = [{**DRIVE, "points": [(20, -30), (20, 0)]}, {**DRIVE, "points": [(26, -30), (21, 0)]}]
        self.assertEqual(len(find_gates(HALL, lines)), 1)

    def test_a_footway_gets_none(self):
        self.assertEqual(find_gates(HALL, [{**DRIVE, "kind": "footway", "points": [(20, -30), (20, 0)]}]), [])

    def test_a_shelter_and_a_hand_built_landmark_get_none(self):
        self.assertEqual(gates([(20, -30), (20, 0)], type="shelter"), [])
        self.assertEqual(gates([(20, -30), (20, 0)], isLandmark=True), [])


if __name__ == "__main__":
    unittest.main()
