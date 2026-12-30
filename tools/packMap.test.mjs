import { gunzipSync, gzipSync } from "node:zlib";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { unpackHeights } from "../src/world/packedHeights";
import { mapVersion, onlyAtBuildings, packHeights, squeezedHeights } from "./packMap.mjs";

const COLUMNS = 7;
const heights = fc.array(fc.integer({ min: -32768, max: 32767 }), { minLength: 0, maxLength: 20 }).map((row) => Int16Array.from(Array.from({ length: row.length * COLUMNS }, (_, index) => row[index % row.length] ^ (index % 5))));

describe("packed heights", () => {
  it("come back exactly as they were, also at the ends of the range", () => {
    fc.assert(fc.property(heights, (levels) => {
      expect(unpackHeights(packHeights(levels, COLUMNS), COLUMNS)).toEqual(levels);
    }));
  });

  it("keep the steps of calm ground apart from those of rough ground", () => {
    const [across, down] = [64, 64];
    const isRough = (index) => index % across >= across / 2;
    const levels = Int16Array.from({ length: across * down }, (_, index) => (isRough(index) ? (index * 7919) % 211 : 50));
    const lows = packHeights(levels, across).slice(-levels.length * 2, -levels.length);
    const calm = lows.slice(0, (across / 2 - 2) * down);
    expect(calm.filter((byte) => byte !== 0).length).toBeLessThan(across);
  });

  it("turn an even slope into almost nothing but zeros", () => {
    const slope = Int16Array.from({ length: COLUMNS * 40 }, (_, index) => 100 + 3 * (index % COLUMNS) + 5 * Math.floor(index / COLUMNS));
    expect(packHeights(slope, COLUMNS).filter((byte) => byte !== 0).length).toBeLessThan(COLUMNS + 42);
  });
});

describe("squeezed heights", () => {
  const columns = 200;
  const count = columns * 200;
  const ordinary = (levels) => gzipSync(packHeights(levels, columns), { level: 9, memLevel: 9 }).length;
  const seeds = new Uint32Array(count).fill(7);
  for (const index of seeds.keys()) seeds[index] = Math.imul(index === 0 ? 7 : seeds[index - 1], 1664525) + 1013904223;
  const rough = Int16Array.from(seeds, (seed, index) => Math.floor(index / columns) + ((seed >>> 24) % 9));
  const repeated = Int16Array.from({ length: count }, (_, index) => ((index % columns) * 7919) % 97);

  it("open in the browser as they were", () => {
    for (const levels of [rough, repeated]) expect(unpackHeights(new Uint8Array(gunzipSync(squeezedHeights(levels, columns))), columns)).toEqual(levels);
  });

  it("are smaller than an ordinary archive on rough ground", () => {
    expect(rough).toHaveLength(count);
    expect(squeezedHeights(rough, columns).length).toBeLessThan(ordinary(rough));
  });

  it("are never larger than an ordinary archive", () => {
    expect(squeezedHeights(repeated, columns).length).toBeLessThanOrEqual(ordinary(repeated));
  });
});

describe("roof heights", () => {
  const area = { west: 0, north: 0 };
  const levels = Int16Array.from({ length: 20 * 20 }, (_, index) => index + 1);
  const kept = onlyAtBuildings(levels, { area, columns: 20, buildings: [{ ring: [[8, 8], [11, 8], [11, 11], [8, 11]] }], margin: 2 });

  it("are kept as they were on and around a building", () => {
    for (let row = 6; row <= 13; row++) for (let column = 6; column <= 13; column++) expect(kept[row * 20 + column]).toBe(levels[row * 20 + column]);
  });

  it("follow the outline of a slanted building, not the box around it", () => {
    const slanted = onlyAtBuildings(levels, { area, columns: 20, buildings: [{ ring: [[2, 2], [4, 2], [18, 16], [18, 18], [16, 18], [2, 4]] }], margin: 1 });
    expect(slanted[10 * 20 + 10]).toBe(levels[10 * 20 + 10]);
    expect(slanted[3 * 20 + 16]).toBe(0);
  });

  it("stay in the outermost cells when a building reaches over the edge of the map", () => {
    const over = onlyAtBuildings(levels, { area, columns: 20, buildings: [{ ring: [[8, -9], [12, -9], [12, -6], [8, -6]] }], margin: 1 });
    expect([...over.slice(8, 12)]).toEqual([...levels.slice(8, 12)]);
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
