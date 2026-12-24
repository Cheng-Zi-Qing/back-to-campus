import { describe, expect, it } from "vitest";
import { createHeightGrid } from "./heightGrid";
import { findOpenWater, measureShoreDistance } from "./shoreDistance";

const SIDE = 60;
const LAND_UNTIL = 20;
const FARTHEST = 25;
const heights = Int16Array.from({ length: SIDE * SIDE }, (_, index) => (index % SIDE < LAND_UNTIL ? 100 : -300));
const { columns, meters } = measureShoreDistance(createHeightGrid({ west: 0, east: SIDE, north: 0, south: SIDE }, heights), 0, FARTHEST);
const row = Array.from(meters.slice(30 * columns, 31 * columns));

describe("distance from the shore", () => {
  it("is nothing on land", () => {
    expect(row.slice(0, LAND_UNTIL).every((meter) => meter === 0)).toBe(true);
  });

  it("grows a metre per metre out on the water", () => {
    expect(row[LAND_UNTIL + 9]).toBeCloseTo(10);
  });

  it("stops at the farthest distance", () => {
    expect(Math.max(...row)).toBe(FARTHEST);
  });
});

describe("open water", () => {
  const POND_FROM = 5;
  const POND_TO = 15;
  const withPond = Int16Array.from({ length: SIDE * SIDE }, (_, index) => (index % SIDE >= LAND_UNTIL || (index % SIDE >= POND_FROM && index % SIDE < POND_TO) ? -300 : 100));
  const open = findOpenWater(measureShoreDistance(createHeightGrid({ west: 0, east: SIDE, north: 0, south: SIDE }, withPond), 0, FARTHEST), { openMeters: FARTHEST, channelHalfWidth: 3 });
  const middle = Array.from(open.slice(30 * SIDE, 31 * SIDE));

  it("reaches all the way to the lake shore", () => {
    expect(middle.slice(LAND_UNTIL).every((cell) => cell === 1)).toBe(true);
  });

  it("leaves out a pond cut off by land", () => {
    expect(middle.slice(0, LAND_UNTIL).every((cell) => cell === 0)).toBe(true);
  });
});

describe("a lagoon joined to the lake by a narrow channel", () => {
  const LAGOON_TO = 14;
  const isChannel = (row: number): boolean => row >= 28 && row < 32;
  const joined = Int16Array.from({ length: SIDE * SIDE }, (_, index) => (index % SIDE < LAGOON_TO || index % SIDE >= LAND_UNTIL || isChannel(Math.floor(index / SIDE)) ? -300 : 100));
  const open = findOpenWater(measureShoreDistance(createHeightGrid({ west: 0, east: SIDE, north: 0, south: SIDE }, joined), 0, FARTHEST), { openMeters: FARTHEST, channelHalfWidth: 3 });

  it("stays calm", () => {
    expect(Array.from(open.slice(10 * SIDE, 10 * SIDE + LAGOON_TO)).every((cell) => cell === 0)).toBe(true);
  });
});
