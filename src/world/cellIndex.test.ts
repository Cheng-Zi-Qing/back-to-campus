import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createCellIndex } from "./cellIndex";
import type { Area } from "./mapPackage";

const side = fc.double({ min: -300, max: 300, noNaN: true });
const size = fc.double({ min: 0, max: 80, noNaN: true });
const area = fc.record({ west: side, north: side, wide: size, long: size }).map(({ west, north, wide, long }): Area => ({ west, north, east: west + wide, south: north + long }));
const holds = ({ west, east, north, south }: Area, x: number, z: number): boolean => x >= west && x <= east && z >= north && z <= south;

describe("index of things by where they lie", () => {
  it("finds everything whose area holds the spot, as looking through all of them would", () => {
    fc.assert(fc.property(fc.array(area, { maxLength: 30 }), side, side, (areas, x, z) => {
      const near = createCellIndex(areas, (one) => one);
      expect(near(x, z).filter((one) => holds(one, x, z))).toEqual(areas.filter((one) => holds(one, x, z)));
    }));
  });

  it("finds things at the very edge of their area", () => {
    fc.assert(fc.property(area, (one) => {
      const near = createCellIndex([one], (it) => it);
      for (const [x, z] of [[one.west, one.north], [one.east, one.south]] as const) expect(near(x, z)).toEqual([one]);
    }));
  });

  it("looks at a few things only, not at the whole campus", () => {
    const spread = Array.from({ length: 1000 }, (_, index): Area => ({ west: index * 20, east: index * 20 + 10, north: 0, south: 10 }));
    expect(createCellIndex(spread, (one) => one)(5005, 5).length).toBeLessThan(4);
  });
});
