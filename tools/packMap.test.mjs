import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { unpackHeights } from "../src/world/packedHeights";
import { mapVersion, packHeights } from "./packMap.mjs";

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

describe("the version of a map", () => {
  const files = [{ name: "map.json", bytes: Buffer.from("a") }, { name: "ground.png", bytes: Buffer.from("b") }];

  it("stays the same for the same files and changes with any of them", () => {
    expect(mapVersion(files)).toBe(mapVersion([...files]));
    expect(mapVersion([files[0], { name: "ground.png", bytes: Buffer.from("c") }])).not.toBe(mapVersion(files));
  });
});
