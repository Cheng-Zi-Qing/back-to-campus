import unittest

from map_query import map_query

BOUNDS = {"south": 1, "west": 2, "north": 3, "east": 4}


class MapQuery(unittest.TestCase):
    def test_a_pinned_date_asks_for_that_day(self):
        self.assertIn('[date:"2026-12-23T00:00:00Z"]', map_query(BOUNDS, "2026-12-23T00:00:00Z"))

    def test_without_a_date_asks_for_today(self):
        self.assertNotIn("[date", map_query(BOUNDS))
        self.assertTrue(map_query(BOUNDS).startswith("[out:json]"))


if __name__ == "__main__":
    unittest.main()
