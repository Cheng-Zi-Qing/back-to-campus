import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { planBuilding } from "./massing";
import { planProjectingGables } from "./projectingGables";

const ring: Building["ring"] = [[0, 0], [30, 0], [30, 16], [20, 16], [20, 18], [12, 18], [12, 16], [0, 16]];
const main = { x: 15, z: 8, alongX: 1, alongZ: 0, length: 30, width: 16 };
const hall = (look: Building["look"]): Building => ({
  id: 5, type: "campus", facade: "redBrick", isPitched: true, year: 1885, name: "Hall", ring, ground: 0, eaves: 12, roof: 14, isLandmark: false, isRoofMeasured: true,
  isOpenRoof: false, street: null, roofColor: null, address: null, isUniversity: true, tiers: [], look, roofForm: { ridge: [1, 0], isHipped: true }, roofPitch: 0.4,
});

describe("gables over projecting bays", () => {
  it("puts one over the bay that stands out and none over the long walls", () => {
    const [gable, ...others] = planProjectingGables(ring, main);
    expect(others).toHaveLength(0);
    expect(gable).toMatchObject({ x: 16, width: 8, length: 10 });
    expect(gable?.alongZ).toBeCloseTo(1);
  });

  it("raises a steep gable on a hipped roof only when the photo shows one", () => {
    const look = { wall: "brick", tint: "#a8492f", windows: "sash" } as const;
    const roofOf = (building: Building) => planBuilding(building, () => 0).masses[0]?.roof ?? [];
    const gables = roofOf(hall({ ...look, gables: { pitch: 1 } })).filter(({ isGable }) => isGable);
    expect(gables).toHaveLength(1);
    expect(gables[0]?.rise).toBeCloseTo(4);
    expect(roofOf(hall(look)).some(({ isGable }) => isGable)).toBe(false);
  });

  it("takes the storey height and frieze from the photo", () => {
    const { recipe } = planBuilding(hall({ wall: "brick", tint: "#a8492f", windows: "tall", floorMeters: 5, friezeMeters: 0.9 }), () => 0);
    expect(recipe).toMatchObject({ floorMeters: 5, friezeMeters: 0.9 });
  });
});
