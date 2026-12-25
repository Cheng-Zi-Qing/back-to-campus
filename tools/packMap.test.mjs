import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { unpackHeights } from "../src/world/packedHeights";
import { mapVersion, onlyAtBuildings, packHeights } from "./packMap.mjs";

const COLUMNS = 7;
const heights = fc.array(fc.integer({ min: -32768, max: 32767 }), { minLength: 0, maxLength: 20 }).map((row) => Int16Array.from(Array.from({ length: row.length * COLUMNS }, (_, index) => row[index % row.length] ^ (index % 5))));

describe("packed heights", () => {
  it("come back exactly as they were, also at the ends of the range", () => {
    fc.assert(fc.property(heights, (levels) => {
      expect(unpackHeights(packHeights(levels, COLUMNS), COLUMNS)).toEqual(levels);
    }));
  });

  it("turn an even slope into almost nothing but zeros", () => {
    const slope = Int16Array.from({ length: COLUMNS * 40 }, (_, index) => 100 + 3 * (index % COLUMNS) + 5 * Math.floor(index / COLUMNS));
    expect(packHeights(slope, COLUMNS).filter((byte) => byte !== 0).length).toBeLessThan(COLUMNS + 42);
  });
});

describe("roof heights", () => {
  const area = { west: 0, north: 0 };
  const levels = Int16Array.from({ length: 20 * 20 }, (_, index) => index + 1);
  const kept = onlyAtBuildings(levels, { area, columns: 20, buildings: [{ ring: [[8, 8], [11, 8], [11, 11], [8, 11]] }], margin: 2 });

  it("are kept as they were on and around a building", () => {
    for (let row = 6; row <= 13; row++) for (let column = 6; column <= 13; column++) expect(kept[row * 20 + column]).toBe(levels[row * 20 + column]);
  });

  it("are left out elsewhere, and the given heights stay untouched", () => {
    expect(kept[0]).toBe(0);
    expect(kept[19 * 20 + 19]).toBe(0);
    expect(levels[0]).toBe(1);
  });
});

describe("the version of a map", () => {
  const files = [{ name: "map.json", bytes: Buffer.from("a") }, { name: "ground.png", bytes: Buffer.from("b") }];

  it("stays the same for the same files and changes with any of them", () => {
    expect(mapVersion(files)).toBe(mapVersion([...files]));
    expect(mapVersion([files[0], { name: "ground.png", bytes: Buffer.from("c") }])).not.toBe(mapVersion(files));
  });
});
