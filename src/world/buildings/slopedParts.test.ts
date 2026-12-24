import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { flatPartsOf, planBuilding } from "./massing";

const slope = { ridge: [1, 0] as [number, number], isHipped: true, pitch: 0.5, eaves: 14, middle: 16.5 };
const hall = (tierSlope: typeof slope | null): Building => ({
  id: 5, type: "campus", facade: "redBrick", isPitched: true, year: 1885, name: "Hall", ring: [[0, 0], [40, 0], [40, 40], [0, 40]], ground: 0, eaves: 6, roof: 16,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: null, roofColor: null, address: null, isUniversity: true,
  tiers: [{ ring: [[0, 0], [40, 0], [40, 20], [0, 20]], base: 6, top: 16, slope: tierSlope }],
});

describe("a tall part beside a low wing", () => {
  it("gets its own sloping roof while the wing stays flat", () => {
    const [wing, tall] = planBuilding(hall(slope), () => 0).masses;
    expect(wing?.roof).toHaveLength(0);
    expect(tall?.roof.length).toBeGreaterThan(0);
    expect(tall?.recipe.pitch).toBe(0.5);
    expect(tall?.top).toBeLessThanOrEqual(slope.eaves);
    expect(flatPartsOf(hall(slope))).toHaveLength(1);
  });

  it("stays flat when no slope was measured", () => {
    expect(planBuilding(hall(null), () => 0).masses.every(({ roof }) => roof.length === 0)).toBe(true);
    expect(flatPartsOf(hall(null))).toHaveLength(2);
  });
});
