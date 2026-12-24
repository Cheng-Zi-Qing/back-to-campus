import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { createWriters, SURFACE_KEYS } from "./meshWriter";
import type { Writers } from "./meshWriter";
import { hasPitchedRoof, planBuilding } from "./massing";
import { roofBoxTops, writeRoofBoxes } from "./roofBoxes";
import { writeBuilding } from "./writeBuilding";

const room = { ring: [[4, 4], [9, 4], [9, 8], [4, 8]] as Building["ring"], base: 12, top: 14.5 };
const wing = { ring: [[12, 2], [38, 2], [38, 28], [12, 28]] as Building["ring"], base: 12, top: 14 };
const hall: Building = {
  id: 7, name: null, type: "campus", facade: "redBrick", ring: [[0, 0], [40, 0], [40, 30], [0, 30]], ground: 0, eaves: 12, roof: 12,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: [20, 50], roofColor: "#999999", isPitched: false, year: null, address: null, isUniversity: true, tiers: [], roofBoxes: [room],
};
const cornersOf = (writers: Writers): number[][] => SURFACE_KEYS.flatMap((key) => {
  const position = writers[key].geometry()?.getAttribute("position");
  return position === undefined ? [] : Array.from({ length: position.count }, (_, index) => [position.getX(index), position.getY(index), position.getZ(index)]);
});

describe("machine rooms on the roof", () => {
  it("stands each one on the roof with walls up to its own top", () => {
    const writers = createWriters();
    writeRoofBoxes(writers, hall, { wall: "brick", tint: "#884433" });
    const heights = cornersOf(writers).map(([, y = 0]) => y);
    expect(Math.min(...heights)).toBeLessThan(room.base);
    expect(Math.max(...heights)).toBeGreaterThanOrEqual(room.top);
  });

  it("faces the walls outward", () => {
    const writers = createWriters();
    writeRoofBoxes(writers, hall, { wall: "brick", tint: "#884433" });
    const walls = writers.metal.geometry();
    const [position, normal] = [walls?.getAttribute("position"), walls?.getAttribute("normal")];
    for (let index = 0; index < (position?.count ?? 0); index++) {
      const outward = ((position?.getX(index) ?? 0) - 6.5) * (normal?.getX(index) ?? 0) + ((position?.getZ(index) ?? 0) - 6) * (normal?.getZ(index) ?? 0);
      expect(outward).toBeGreaterThan(0);
    }
  });

  it("builds a large upper part in the wall of the hall and a small one in metal", () => {
    const [small, large] = [createWriters(), createWriters()];
    writeRoofBoxes(small, hall, { wall: "brick", tint: "#884433" });
    writeRoofBoxes(large, { ...hall, roofBoxes: [wing] }, { wall: "brick", tint: "#884433" });
    expect([small.brick.geometry(), large.metal.geometry()]).toEqual([null, null]);
    expect(small.metal.geometry()).not.toBeNull();
    expect(large.brick.geometry()).not.toBeNull();
  });

  it("closes every box with a flat top", () => {
    expect(roofBoxTops(hall).map(({ eaves, isRoofMeasured, tiers }) => [eaves, isRoofMeasured, tiers.length])).toEqual([[14.5, false, 0]]);
  });

  it("leaves them off a pitched roof, which hides them", () => {
    const pitched: Building = { ...hall, type: "house", isPitched: true };
    expect(hasPitchedRoof(pitched)).toBe(true);
    expect(roofBoxTops(pitched)).toEqual([]);
    const [plain, boxed] = [createWriters(), createWriters()];
    writeBuilding(plain, planBuilding({ ...pitched, roofBoxes: [] }, () => 0), { detail: "far", roofAt: () => 0 });
    writeBuilding(boxed, planBuilding(pitched, () => 0), { detail: "far", roofAt: () => 0 });
    expect(cornersOf(boxed).length).toBe(cornersOf(plain).length);
  });
});
