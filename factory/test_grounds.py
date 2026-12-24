import unittest

from grounds import named_grounds

SQUARE = [(0, 0), (9, 0), (9, 9), (0, 0)]


class Grounds(unittest.TestCase):
    def test_named_parks_come_after_the_grounds_written_by_hand(self):
        features = [(1, {"leisure": "park", "name": "Hill Park"}, SQUARE), (2, {"leisure": "park"}, SQUARE), (3, {"leisure": "pitch", "name": "Diamond 5"}, SQUARE)]
        found = named_grounds(features, [{"name": "The Green", "ring": [[0, 0], [1, 0], [1, 1]], "source": "map"}])
        self.assertEqual([ground["name"] for ground in found], ["The Green", "Hill Park"])
        self.assertNotIn("source", found[0])
        self.assertEqual(found[1]["ring"], [[0, 0], [9, 0], [9, 9]])


if __name__ == "__main__":
    unittest.main()
