import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { groupIntoChunks, splitArea } from "./chunks";

const spots = fc.array(fc.record({ x: fc.integer({ min: -2000, max: 2000 }), z: fc.integer({ min: -2000, max: 2000 }) }));

describe("groupIntoChunks", () => {
  it("keeps every item exactly once", async () => {
    await fc.assert(fc.property(spots, (items) => groupIntoChunks(items, 300, (spot) => spot).flatMap((chunk) => chunk.items).length === items.length));
  });

  it("keeps every item within half a chunk of its center", async () => {
    await fc.assert(
      fc.property(spots, (items) =>
        groupIntoChunks(items, 300, (spot) => spot).every((chunk) => chunk.items.every(({ x, z }) => Math.abs(x - chunk.x) <= 150 && Math.abs(z - chunk.z) <= 150)),
      ),
    );
  });
});

describe("splitArea", () => {
  it("covers the area without overlap", () => {
    const pieces = splitArea({ west: -170, east: 90, north: -190, south: 110 }, 100);
    expect(pieces.reduce((total, { west, east, north, south }) => total + (east - west) * (south - north), 0)).toBe(260 * 300);
  });
});
