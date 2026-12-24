import json
import unittest
from datetime import UTC, datetime
from datetime import UTC, datetime

from map_query import OSM_KEYS, is_whole, map_queries, map_query, merged, snapshot_needed, snapshot_needed

BOUNDS = {"south": 1, "west": 2, "north": 3, "east": 4}


class MapQuery(unittest.TestCase):
    def test_a_pinned_date_asks_for_that_day(self):
        self.assertIn('[date:"2026-12-23T00:00:00Z"]', map_query(BOUNDS, "2026-12-23T00:00:00Z"))

    def test_without_a_date_asks_for_today(self):
        self.assertNotIn("[date", map_query(BOUNDS))
        self.assertTrue(map_query(BOUNDS).startswith("[out:json]"))

    def test_a_date_of_this_week_is_answered_by_the_current_map(self):
        now = datetime(2026, 12, 24, tzinfo=UTC)
        self.assertIsNone(snapshot_needed("2026-12-20T00:00:00Z", now))
        self.assertIsNone(snapshot_needed(None, now))
        self.assertEqual(snapshot_needed("2026-12-01T00:00:00Z", now), "2026-12-01T00:00:00Z")

    def test_a_date_of_this_week_is_answered_by_the_current_map(self):
        now = datetime(2026, 12, 24, tzinfo=UTC)
        self.assertIsNone(snapshot_needed("2026-12-20T00:00:00Z", now))
        self.assertIsNone(snapshot_needed(None, now))
        self.assertEqual(snapshot_needed("2026-12-01T00:00:00Z", now), "2026-12-01T00:00:00Z")

    def test_small_queries_together_ask_for_everything_once(self):
        queries = map_queries(BOUNDS, "2026-12-23T00:00:00Z")
        for wanted in [*(f'way["{key}"]' for key in OSM_KEYS), *(f'relation["{key}"]' for key in OSM_KEYS), 'node["natural"="tree"]', 'node["entrance"]']:
            self.assertEqual(sum(wanted in query for query in queries.values()), 1, wanted)
        self.assertTrue(all("[date:" in query for query in queries.values()))

    def test_an_answer_cut_short_by_the_server_is_not_whole(self):
        self.assertFalse(is_whole(json.dumps({"elements": [{"id": 1}], "remark": "runtime error: out of memory"}).encode()))
        self.assertFalse(is_whole(b"<html>too busy</html>"))
        self.assertTrue(is_whole(json.dumps({"elements": []}).encode()))

    def test_an_element_found_twice_is_kept_once_with_nodes_first(self):
        way, node = {"type": "way", "id": 7}, {"type": "node", "id": 7}
        first, second = {"osm3s": {"timestamp_osm_base": "then"}, "elements": [way]}, {"osm3s": {}, "elements": [way, node]}
        self.assertEqual(merged([first, second])["elements"], [node, way])


if __name__ == "__main__":
    unittest.main()
