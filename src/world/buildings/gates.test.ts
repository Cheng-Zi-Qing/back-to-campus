import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { planBuilding } from "./massing";
import type { BuildingPlan } from "./massing";
import { wallFrame } from "./meshWriter";
import type { WallOpening } from "./wallPlan";

const hall: Building = {
  id: 7, name: null, type: "campus", facade: "redBrick", ring: [[0, 0], [40, 0], [40, 30], [0, 30]], ground: 0, eaves: 12, roof: 12,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: [20, 60], roofColor: null, isPitched: false, year: null, address: null, isUniversity: true, tiers: [], gates: [[12, 0]],
};
type Found = Readonly<{ opening: WallOpening; x: number; z: number; mass: number }>;
const gatesOf = ({ masses }: BuildingPlan): Found[] => masses.flatMap(({ sides }, mass) => sides.flatMap(({ from, to, rows }) => rows.flatMap(({ openings }) => openings.filter(({ kind, foot }) => foot !== undefined && (kind === "vehicleGate" || kind === "garageDoor")).map((opening) => {
  const [x, , z] = wallFrame(from, to).at((opening.left + opening.right) / 2, 0, 0);
  return { opening, x, z, mass };
}))));

describe("vehicle gates", () => {
  it("opens the wall where the driveway arrives, at the height of the driveway", () => {
    const [gate, ...others] = gatesOf(planBuilding(hall, () => 1.4));
    expect(others).toEqual([]);
    expect([gate?.x, gate?.z]).toEqual([expect.closeTo(12, 5), expect.closeTo(0, 5)]);
    expect(gate?.opening.foot?.bottom).toBeCloseTo(1.4, 1);
  });

  it("gives a parking ramp an open, wider gate and any other building a roller door", () => {
    const widthOf = (type: Building["type"]): readonly [string | undefined, number] => {
      const opening = gatesOf(planBuilding({ ...hall, type }, () => 0))[0]?.opening;
      return [opening?.kind, (opening?.right ?? 0) - (opening?.left ?? 0)];
    };
    expect([widthOf("campus")[0], widthOf("ramp")[0]]).toEqual(["garageDoor", "vehicleGate"]);
    expect(widthOf("ramp")[1]).toBeGreaterThan(widthOf("campus")[1]);
  });

  it("leaves no window behind the gate", () => {
    const { masses } = planBuilding(hall, () => 0);
    const gate = gatesOf({ masses } as BuildingPlan)[0]?.opening;
    const side = masses[0]?.sides.find(({ rows }) => rows.some(({ openings }) => openings.some((opening) => opening === gate)));
    const { bottom = 0, top = 0 } = gate?.foot ?? {};
    const hidden = (side?.rows ?? []).filter((row) => row.bottom < top && row.top > bottom).flatMap(({ openings }) => openings.filter((opening) => opening !== gate && opening.right > (gate?.left ?? 0) && opening.left < (gate?.right ?? 0)));
    expect(hidden).toEqual([]);
  });

  it("keeps the gate inside a wall when the driveway arrives at the corner", () => {
    const gate = gatesOf(planBuilding({ ...hall, gates: [[0.4, 0]] }, () => 0))[0]?.opening;
    expect(gate?.left).toBeGreaterThan(0);
    expect(gate?.right).toBeLessThan(40);
  });

  it("puts the gate in the upper part when the driveway arrives above the base", () => {
    const tier = { ring: [[0, 0], [40, 0], [40, 20], [0, 20]] as Building["ring"], base: 3, top: 14 };
    const found = gatesOf(planBuilding({ ...hall, eaves: 3, tiers: [tier] }, () => 3));
    expect(found.map(({ mass }) => mass)).toEqual([1]);
  });

  it("reaches a garage below the first floor, with no second wall drawn over the foundation", () => {
    const plan = planBuilding(hall, () => -2);
    expect(gatesOf(plan)[0]?.opening.foot?.bottom).toBeCloseTo(-2, 1);
    const floor = plan.masses[0]?.bottom ?? 0;
    expect(plan.masses[0]?.sides.flatMap(({ rows }) => rows).filter(({ bottom }) => bottom < floor)).toEqual([]);
  });

  it("does not cut a gate into the main entrance", () => {
    const plan = planBuilding({ ...hall, gates: [[20, 30]] }, () => 0);
    expect(plan.masses[0]?.sides.some(({ entrance }) => entrance !== null)).toBe(true);
    expect(gatesOf(plan)).toEqual([]);
  });

  it("moves beside the front door of a house when both want the same spot", () => {
    const home: Building = { ...hall, type: "apartment", ring: [[0, 0], [14, 0], [14, 12], [0, 12]], street: [7, 40], eaves: 7, roof: 7, gates: [[7, 12]] };
    const openings = planBuilding(home, () => 0).masses[0]?.sides.flatMap(({ rows }) => rows.flatMap((row) => row.openings)) ?? [];
    const [door, gate] = [openings.find(({ kind }) => kind === "door"), openings.find(({ kind }) => kind === "garageDoor")];
    expect(door).toBeDefined();
    expect(gate).toBeDefined();
    expect((gate?.left ?? 0) > (door?.right ?? 0) || (gate?.right ?? 0) < (door?.left ?? 0)).toBe(true);
  });

  it("changes nothing on a building without driveways", () => {
    const { gates: _, ...plain } = hall;
    expect(planBuilding({ ...hall, gates: [] }, () => 0)).toMatchObject({ masses: planBuilding(plain, () => 0).masses.map(({ sides }) => ({ sides: sides.map(({ rows }) => ({ rows })) })) });
  });
});
