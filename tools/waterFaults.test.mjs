import { describe, expect, it } from "vitest";
import { bankFaults, openWaterSpots, patchLook, waterFaults } from "./waterFaults.mjs";

const even = (color) => Array.from({ length: 64 }, () => color);
const blotched = (dark, light) => Array.from({ length: 64 }, (_, index) => (Math.floor(index / 8) % 4 < 2 ? dark : light));
const OLIVE = [102, 103, 89];
const MUD = [128, 112, 82];
const SKY = [150, 180, 225];
const spot = { x: -300, z: -150 };
const riverOf = (overrides) => ({ spot, aerial: patchLook(even(OLIVE)), down: patchLook(even(OLIVE)), far: patchLook(even([150, 165, 185])), sky: patchLook(even(SKY)), ...overrides });

describe("faults of the water", () => {
  it("passes water that has the aerial's color from above and mirrors the sky far away", () => {
    expect(waterFaults(riverOf({}))).toEqual([]);
  });

  it("reports water that is browner from above than the aerial shows", () => {
    expect(waterFaults(riverOf({ down: patchLook(even(MUD)) })).join("\n")).toMatch(/from above .*aerial #666759, ours #807052/);
  });

  it("reports blotches the aerial does not have", () => {
    expect(waterFaults(riverOf({ down: patchLook(blotched([84, 85, 72], [122, 123, 108])) })).join("\n")).toMatch("blotches");
  });

  it("allows the blotches the aerial has itself", () => {
    const patches = patchLook(blotched([84, 85, 72], [122, 123, 108]));
    expect(waterFaults(riverOf({ aerial: patches, down: patches }))).toEqual([]);
  });

  it("reports far water that stays the color of the water body instead of mirroring the sky", () => {
    expect(waterFaults(riverOf({ far: patchLook(even(OLIVE)) })).join("\n")).toMatch("does not mirror the sky");
  });
});

describe("open water spots", () => {
  const [columns, rows] = [400, 1500];
  const area = { west: -200, north: -750 };
  const riverBetween = (west, east) => Int16Array.from({ length: columns * rows }, (_, index) => (index % columns >= west && index % columns < east ? -300 : 500));
  const found = openWaterSpots({ centimeters: riverBetween(150, 250), columns, rows, area, waterLevel: 0 }, 3);

  it("stands in the middle of the river, away from the banks, and looks along it", () => {
    expect(found).toHaveLength(3);
    for (const { x, heading } of found) {
      expect(Math.abs(x)).toBeLessThanOrEqual(20);
      expect(Math.abs(Math.sin(heading))).toBeLessThan(0.1);
    }
  });

  it("spreads the spots along the water", () => {
    const places = found.map(({ z }) => z).toSorted((a, b) => a - b);
    expect(places[1] - places[0]).toBeGreaterThanOrEqual(400);
    expect(places[2] - places[1]).toBeGreaterThanOrEqual(400);
  });

  it("finds nothing in a ditch too narrow to judge", () => {
    expect(openWaterSpots({ centimeters: riverBetween(195, 215), columns, rows, area, waterLevel: 0 }, 3)).toEqual([]);
  });
});

describe("the far bank in the water", () => {
  const [TREES, BRIGHT] = [[50, 62, 40], [170, 185, 200]];
  const before = (water, bank = TREES) => bankFaults({ at: "10,20", bank: patchLook(even(bank)), water: patchLook(even(water)), sky: patchLook(even(BRIGHT)) });

  it("is seen when the water before dark trees is dark", () => {
    expect(before([78, 84, 72])).toEqual([]);
  });

  it("is reported missing when the water before dark trees is as bright as the sky", () => {
    expect(before([165, 178, 190]).join()).toMatch("the far bank is missing in the water");
  });

  it("is not judged when the bank is as bright as the sky", () => {
    expect(before([165, 178, 190], [160, 165, 170])).toEqual([]);
  });
});
