import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { planBuilding } from "./massing";
import { porchSpan } from "./porch";
import { recipeFor } from "./recipe";

const outline: Building["ring"] = [[0, 0], [4, 0], [4, -1], [10, -1], [10, 0], [14, 0], [14, 9], [0, 9]];
const house: Building = {
  id: 11, name: "House", type: "house", facade: "redBrick", ring: outline, ground: 0, eaves: 6, roof: 7.5, isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: [7, -30],
  roofColor: null, isPitched: true, year: null, address: null, isUniversity: true, tiers: [], look: { wall: "siding", tint: "#dddddd", windows: "sash" },
};
const withPorch = (porch: NonNullable<Building["look"]>["porch"]): Building => ({ ...house, look: { wall: "siding", tint: "#dddddd", windows: "sash", porch } });

describe("photographed porches", () => {
  it("decides the porch instead of chance", () => {
    for (const id of [1, 2, 3, 4, 5, 6]) {
      expect(recipeFor({ ...withPorch("none"), id }).hasPorch).toBe(false);
      expect(recipeFor({ ...withPorch("full"), id }).hasPorch).toBe(true);
    }
  });

  it("runs past the bay to both corners when it is full width, and stays at the door when it is a portico", () => {
    const front = planBuilding(withPorch("full"), () => 0).masses[0]?.sides.find(({ isFront }) => isFront);
    if (front === undefined) throw new Error("house has no front");
    const full = porchSpan(front, outline, "full");
    expect(full.right - full.left).toBeCloseTo(14, 6);
    const portico = porchSpan(front, outline, "portico");
    expect(portico.right - portico.left).toBeLessThan(5);
  });
});
