import { describe, expect, it } from "vitest";
import type { Entrance } from "./hallEntrances";
import { buildPentacrestHall, EAST_HALL, WEST_HALL } from "./pentacrestHall";

const plan = [[-20, -30], [20, -30], [20, 30], [-20, 30]] as const;

describe.each([["west", WEST_HALL], ["east", EAST_HALL]])("%s Pentacrest hall", (_, style) => {
  const parts = buildPentacrestHall({ ring: plan, top: 17.1, groundAt: () => -0.5, style, portico: null, entrances: [] });

  it("keeps the main walls on the mapped footprint", () => {
    const wall = parts.get("smoothStone");
    wall?.computeBoundingBox();
    expect(wall?.boundingBox?.max.x ?? 0).toBeLessThan(21.2);
    expect(wall?.boundingBox?.min.x ?? 0).toBeGreaterThan(-21.2);
  });

  it("rises to the surveyed roof height", () => {
    const wall = parts.get("smoothStone");
    expect(wall?.boundingBox?.max.y).toBeCloseTo(17.4, 2);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) {
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    }
  });
});

describe("Pentacrest hall doors", () => {
  const doorsOf = (entrances: readonly Entrance[]) => {
    const door = buildPentacrestHall({ ring: [[-10, -34], [10, -34], [10, 34], [-10, 34]], top: 16.3, groundAt: () => -0.7, style: WEST_HALL, portico: null, entrances }).get("door");
    door?.computeBoundingBox();
    return door?.boundingBox;
  };

  it("has no door unless one is listed", () => {
    expect(doorsOf([])).toBeUndefined();
  });

  it("puts the two east doors symmetrically, reachable from the ground", () => {
    const bounds = doorsOf([{ side: "east", bays: [3, 11], kind: "framed", hasGrille: false }]);
    expect(bounds?.min.x).toBeGreaterThan(9.9);
    expect((bounds?.min.z ?? 0) + (bounds?.max.z ?? 0)).toBeCloseTo(0, 1);
    expect(bounds?.min.y).toBeCloseTo(-0.7 + 0.62, 1);
  });

  it("puts the arched door in the middle of the west side", () => {
    const bounds = doorsOf([{ side: "west", bays: [7], kind: "arched", hasGrille: false }]);
    expect(bounds?.max.x).toBeLessThan(-9.9);
    expect((bounds?.min.z ?? 0) + (bounds?.max.z ?? 0)).toBeCloseTo(0, 1);
  });
});
