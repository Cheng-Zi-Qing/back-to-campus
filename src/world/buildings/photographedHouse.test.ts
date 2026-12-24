import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { planChimney } from "./chimneys";
import { planBrackets } from "./cornice";
import { enclosedOpenings, taperedSpots } from "./flatPorch";
import { planBuilding } from "./massing";
import { roofShapes } from "./pitchedRoof";
import { planProjectingGables } from "./projectingGables";
import { porchSpan } from "./porch";

const ring: Building["ring"] = [[0, 0], [8, 0], [8, 11], [0, 11]];
const look = { wall: "siding", tint: "#dddddd", windows: "sash" } as const;
const house = (extra: Partial<NonNullable<Building["look"]>>): Building => ({
  id: 11, name: "House", type: "house", facade: "redBrick", ring, ground: 0, eaves: 6, roof: 7, isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: [4, -30],
  roofColor: null, isPitched: true, year: null, address: null, isUniversity: true, tiers: [], roofForm: { ridge: [1, 0], isHipped: false }, look: { ...look, ...extra },
});
const massOf = (building: Building) => {
  const [mass] = planBuilding(building, () => 0).masses;
  if (mass === undefined) throw new Error("house has no mass");
  return mass;
};

describe("a house described from a photograph", () => {
  it("takes wall height, pitch, ridge and overhang from the photo", () => {
    const mass = massOf(house({ roofShape: { ridge: "northSouth", pitch: 0.5, wallMeters: 6.3, overhang: 0.8 } }));
    expect(mass.top).toBeCloseTo(6.3);
    expect(mass.roof[0]?.rise).toBeCloseTo(2);
    expect(Math.abs(mass.roof[0]?.rect.alongZ ?? 0)).toBeCloseTo(1);
    expect(roofShapes(mass)[0]?.overhang).toBe(0.8);
  });

  it("puts the front door where the photo shows it, counted from the viewer's left", () => {
    const front = massOf(house({ doorAt: 0.2 })).sides.find(({ isFront }) => isFront);
    const door = front?.rows.flatMap(({ openings }) => openings).find(({ kind }) => kind === "door");
    expect(((door?.left ?? 0) + (door?.right ?? 0)) / 2).toBeCloseTo(1.6);
  });

  it("stands the chimney at its measured spot", () => {
    const rect = { x: 4, z: 5.5, alongX: 0, alongZ: 1, length: 11, width: 8 };
    const chimney = planChimney(house({ chimney: { x: 1, z: 3.5, above: 0.2 } }), { rect, eaves: 6, rise: 2, isHipped: false });
    expect(((chimney?.left ?? 0) + (chimney?.right ?? 0)) / 2).toBeCloseTo(-2);
    expect(((chimney?.back ?? 0) + (chimney?.front ?? 0)) / 2).toBeCloseTo(3);
    expect(chimney?.top).toBeCloseTo(8.2);
  });

  it("spaces windows as the photo shows", () => {
    const upstairs = (bayMeters: number) => massOf(house({ bayMeters })).sides.find(({ isFront }) => isFront)?.rows.at(-1)?.openings.length;
    expect(upstairs(2.4)).toBe(3);
    expect(upstairs(3.6)).toBe(2);
  });

  it("carries the eaves on brackets from corner to corner", () => {
    const brackets = planBrackets({ left: 0, right: 8, top: 6 });
    expect(brackets[0]?.left).toBe(0);
    expect(brackets.at(-1)?.right).toBeCloseTo(8);
    expect(brackets.every(({ top }) => top === 6)).toBe(true);
  });

  it("raises gables only on the sides the photo names", () => {
    const main = { x: 4, z: 5.5, alongX: 0, alongZ: 1, length: 11, width: 8 };
    expect(planProjectingGables(ring, main)).toHaveLength(4);
    const [south, ...others] = planProjectingGables(ring, main, ["south"]);
    expect(others).toHaveLength(0);
    expect(south?.alongZ).toBeCloseTo(1);
  });
});

describe("flat-roofed porches", () => {
  it("put a portico over a door that is off centre", () => {
    const front = massOf(house({ porch: "portico", doorAt: 0.3 })).sides.find(({ isFront }) => isFront);
    if (front === undefined) throw new Error("house has no front");
    const { left, right } = porchSpan(front, ring, "portico");
    expect((left + right) / 2).toBeCloseTo(2.4);
  });

  it("frame the steps with a tapered pier on the open side of the door", () => {
    expect(taperedSpots({ left: 0, right: 8 }, 1.3)).toHaveLength(3);
    expect(taperedSpots({ left: 0, right: 8 }, 1.3)[1]).toBeGreaterThan(1.3 + 0.7);
    expect(taperedSpots({ left: 0, right: 3 }, 1.3)).toHaveLength(2);
  });

  it("keep the window clear of the door and the corner", () => {
    const { window, door } = enclosedOpenings({ left: 0, right: 10 }, 7.2);
    expect(window?.left).toBeGreaterThanOrEqual(1);
    expect(window?.right).toBeLessThan(door.left);
  });

  it("can stop short of the far corner", () => {
    const front = massOf(house({ porch: "enclosed" })).sides.find(({ isFront }) => isFront);
    if (front === undefined) throw new Error("house has no front");
    const { left, right } = porchSpan(front, ring, "enclosed", [0, 0.7]);
    expect([left, right].map((value) => Number(value.toFixed(3)))).toEqual([0, 5.6]);
  });
});
