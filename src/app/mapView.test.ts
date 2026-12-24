import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fitArea, placeLabels, toScreen, toSpot, zoomAt } from "./mapView";

const size = { width: 800, height: 600 };
const number = (min: number, max: number) => fc.double({ min, max, noNaN: true });
const view = fc.record({ x: number(-900, 900), z: number(-900, 900), scale: number(0.1, 8) });

describe("map view", () => {
  it("returns to the same spot after going to the screen and back", async () => {
    await fc.assert(fc.property(view, number(-900, 900), number(-900, 900), (seen, x, z) => {
      const back = toSpot(seen, size, toScreen(seen, size, { x, z }));
      return Math.abs(back.x - x) < 1e-6 && Math.abs(back.z - z) < 1e-6;
    }));
  });

  it("keeps the spot under the pointer while zooming", async () => {
    await fc.assert(fc.property(view, number(0, 800), number(0, 600), number(0.5, 2), (seen, left, top, factor) => {
      const before = toSpot(seen, size, { left, top });
      const after = toSpot(zoomAt(seen, size, { pointer: { left, top }, factor, limits: { min: 0.1, max: 8 } }), size, { left, top });
      return Math.hypot(before.x - after.x, before.z - after.z) < 1e-6;
    }));
  });

  it("shows the whole area with north on top", () => {
    const area = { west: -1000, east: 1000, north: -500, south: 500 };
    const seen = fitArea(area, size);
    const corner = toScreen(seen, size, { x: area.west, z: area.north });
    expect(corner.left).toBeGreaterThanOrEqual(0);
    expect(corner.top).toBeGreaterThanOrEqual(0);
    expect(corner.top).toBeLessThan(size.height / 2);
  });

  it("puts a spot due north straight above, at twelve o'clock", async () => {
    await fc.assert(fc.property(view, number(1, 900), (seen, distance) => {
      const { left, top } = toScreen(seen, size, { x: seen.x, z: seen.z - distance });
      return left === size.width / 2 && top < size.height / 2;
    }));
  });

  it("drops a label that would cover an earlier one", () => {
    const labels = [{ left: 0, top: 0, width: 80, height: 14 }, { left: 40, top: 5, width: 80, height: 14 }, { left: 0, top: 40, width: 80, height: 14 }];
    expect(placeLabels(labels)).toEqual([labels[0], labels[2]]);
  });
});
