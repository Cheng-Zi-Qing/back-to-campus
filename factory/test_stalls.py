import math
import unittest

import numpy as np

from ground_plan import Canvas
from stalls import find_rows

CANVAS = Canvas(west=-30.0, north=-30.0, width=60, depth=60)
RING = [[-25.0, -20.0], [25.0, -20.0], [25.0, 20.0], [-25.0, 20.0]]


def lot(car_rows, paint=(40, 60, 110)):
    colors = np.full((*CANVAS.shape, 3), 165.0, "f4")
    for north, west, east in car_rows:
        for car in np.arange(west, east, 2.7):
            colors[CANVAS.row(north + 0.3):CANVAS.row(north + 4.9), CANVAS.column(car + 0.4):CANVAS.column(car + 2.3)] = paint
    paved = np.zeros(CANVAS.shape, bool)
    paved[CANVAS.row(-20):CANVAS.row(20), CANVAS.column(-25):CANVAS.column(25)] = True
    return colors, paved


def rows_in(car_rows):
    colors, paved = lot(car_rows)
    return find_rows(CANVAS, RING, colors, {"lots": paved, "open": paved})


def back_to_front(row):
    return sorted((row["start"][1], row["start"][1] + row["depth"][1]))


class StallsTest(unittest.TestCase):
    def test_a_row_of_cars_becomes_a_row_of_stalls_open_to_the_aisle(self):
        [row] = rows_in([(-20, -20, 20)])
        self.assertAlmostEqual(row["stalls"], 15, delta=1)
        self.assertAlmostEqual(math.hypot(*row["step"]), 2.7, places=2)
        north, south = back_to_front(row)
        self.assertAlmostEqual(north, -20, delta=0.8)
        self.assertAlmostEqual(south, -14.8, delta=0.8)
        self.assertGreater(row["depth"][1], 0)

    def test_cars_nose_to_nose_make_two_rows_that_do_not_overlap(self):
        first, second = sorted((back_to_front(row) for row in rows_in([(-5.2, -20, 20), (0, -20, 20)])))
        self.assertLess(first[1], second[0] + 0.7)
        self.assertAlmostEqual(second[1], 5.2, delta=1)

    def test_an_empty_lot_gets_no_guessed_stalls(self):
        self.assertEqual(rows_in([]), [])

    def test_two_cars_are_not_a_row(self):
        self.assertEqual(rows_in([(-20, 0, 5)]), [])


if __name__ == "__main__":
    unittest.main()
