import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from start_building import checklist, ground_beside, remembered_note, street_views, wall_of, ways_in

RING = [[10, 10], [30, 10], [30, 50], [10, 50]]
AREA = {"west": 0, "east": 60, "north": 0, "south": 60}
SLOPE = np.repeat(np.arange(60)[:, None] * -10, 60, axis=1)
BUILDING = {"name": "Hall", "ring": RING, "roof": 12.0, "eaves": 8.0, "tiers": [{"base": 8.0, "top": 12.0}], "address": None, "year": 1960}


class StartBuilding(unittest.TestCase):
    def test_finds_the_wall_on_each_side(self):
        self.assertEqual(wall_of(RING, (1, 0))["edge"], 30)
        self.assertEqual(wall_of(RING, (0, -1))["edge"], 10)
        self.assertEqual(wall_of(RING, (1, 0))["length"], 40)

    def test_measures_how_far_the_ground_falls_along_a_wall(self):
        first, last = ground_beside(SLOPE, AREA, RING, (1, 0))
        self.assertAlmostEqual(first - last, 4.0, delta=0.11)

    def test_lists_every_side_with_unfinished_rows(self):
        text = checklist(BUILDING, SLOPE, AREA)
        for side in ("## East side", "## South side", "## West side", "## North side"):
            self.assertIn(side, text)
        self.assertEqual(text.count("| missing |"), 12)

    def test_lists_every_mapped_way_into_the_building(self):
        summary = {
            "lines": [{"kind": "service", "points": [[60, 30], [30, 30]]}, {"kind": "footway", "points": [[10, 20], [0, 20]]}, {"kind": "footway", "points": [[50, 50], [55, 50]]}],
            "entrances": [{"x": 20, "z": 10}, {"x": 90, "z": 90}],
        }
        rows = ways_in(summary, RING).split("\n")
        self.assertEqual(len(rows), 3)
        self.assertIn("driveway", rows[0])
        self.assertIn("(30.0, 30.0)", rows[0])
        self.assertIn("(10.0, 20.0)", rows[1])
        self.assertIn("(20.0, 10.0)", rows[2])
        self.assertIn("look for them in the photos", ways_in({"lines": [], "entrances": []}, RING))

    def test_personal_memories_come_from_the_private_file_only(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "memories.json"
            self.assertEqual(remembered_note(file, "hall"), "none yet")
            file.write_text(json.dumps({"places": [{"id": "hall", "note": "glass door"}]}))
            self.assertEqual(remembered_note(file, "hall"), "glass door")

    def test_links_to_street_views_that_look_at_each_side(self):
        views = street_views({"latitude": 40.0, "longitude": -90.0}, RING).split("\n")
        self.assertEqual(len(views), 4)
        self.assertEqual([line.count("map_action=pano") for line in views], [3, 3, 3, 3])
        west = next(line for line in views if "West side" in line)
        self.assertIn("heading=90", west)
        self.assertIn(",-90.000047", west)


if __name__ == "__main__":
    unittest.main()
