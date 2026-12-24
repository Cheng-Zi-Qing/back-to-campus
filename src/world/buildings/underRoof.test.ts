import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { planBuilding } from "./massing";
import { createWriters, wallFrame } from "./meshWriter";
import { planUnderRoof } from "./underRoof";
import { writeBuilding } from "./writeBuilding";

const cottage = (ring: Building["ring"]): Building => ({
  id: 12, type: "house", facade: "redBrick", isPitched: true, year: null, name: null, ring, ground: 0, eaves: 3.4, roof: 5.4,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: [6, 40], roofColor: null, address: null, isUniversity: false, tiers: [],
  roofForm: { ridge: [1, 0], isHipped: false },
});
const RECESSED: Building["ring"] = [[0, 0], [12, 0], [12, 7.4], [8, 7.4], [8, 8], [4, 8], [4, 7.4], [0, 7.4]];
const ROOF_THICKNESS = 0.16;
const WALL_INTO_ROOF = 0.05;
const PLAIN: Building["ring"] = [[0, 0], [12, 0], [12, 8], [0, 8]];

describe("walls under a pitched roof", () => {
  const partsOf = (ring: Building["ring"]) => {
    const [mass] = planBuilding(cottage(ring), () => 0).masses;
    if (mass === undefined) throw new Error("cottage has no walls");
    return { mass, parts: mass.sides.flatMap((side) => planUnderRoof(mass, side)) };
  };

  it("reach up to the roof where the outline steps back from the eaves", () => {
    const { mass, parts } = partsOf(RECESSED);
    const writers = createWriters();
    writeBuilding(writers, planBuilding(cottage(RECESSED), () => 0), { detail: "near", roofAt: () => 0 });
    const roof = new Mesh(writers.shingle.geometry() ?? undefined, new MeshBasicMaterial({ side: DoubleSide }));
    const gaps = mass.sides.flatMap((side) => planUnderRoof(mass, side).map(({ from, to }) => {
      const [x, , z] = wallFrame(side.from, side.to).at((from.along + to.along) / 2, 0, 0);
      const heights = new Raycaster(new Vector3(x, mass.top - 1, z), new Vector3(0, 1, 0)).intersectObject(roof).map(({ point }) => point.y);
      return Math.max(...heights) - ROOF_THICKNESS - (from.y + to.y) / 2;
    }));
    expect(parts.length).toBeGreaterThan(0);
    expect(gaps).toHaveLength(parts.length);
    for (const gap of gaps) expect(Math.abs(gap + WALL_INTO_ROOF)).toBeLessThan(0.02);
  });

  it("reach up along the whole eave, corners included", () => {
    const { mass } = partsOf(RECESSED);
    const eave = mass.sides.filter(({ from, to }) => Math.abs(from.z - 7.4) < 0.01 && Math.abs(to.z - 7.4) < 0.01);
    expect(eave).toHaveLength(2);
    for (const side of eave) {
      const covered = planUnderRoof(mass, side).reduce((total, { from, to }) => total + to.along - from.along, 0);
      expect(covered).toBeCloseTo(wallFrame(side.from, side.to).length, 6);
    }
  });

  it("reach up to a corner that lies just outside the edge of the roof", () => {
    const { mass } = partsOf(PLAIN);
    const narrow = { ...mass, roof: mass.roof.map(({ rect, rise }) => ({ rise, rect: { ...rect, length: rect.length - 1, width: rect.width + 1 } })) };
    const eave = mass.sides.filter(({ from, to }) => Math.abs(from.z - to.z) < 0.01);
    expect(eave).toHaveLength(2);
    for (const side of eave) {
      const covered = planUnderRoof(narrow, side);
      expect(covered[0]?.from.along).toBe(0);
      expect(covered.at(-1)?.to.along).toBeCloseTo(12, 6);
    }
  });

  it("need nothing added when the roof sits on them", () => {
    expect(partsOf(PLAIN).parts).toEqual([]);
  });

  it("are drawn with the rest of the building", () => {
    const wallSpots = (ring: Building["ring"]): number[] => {
      const writers = createWriters();
      writeBuilding(writers, planBuilding(cottage(ring), () => 0), { detail: "near", roofAt: () => 0 });
      return Array.from((writers.siding.geometry() ?? writers.brick.geometry())?.getAttribute("position").array ?? []);
    };
    const { mass } = partsOf(RECESSED);
    const between = wallSpots(RECESSED).filter((value, index, all) => index % 3 === 1 && value > mass.top + 0.02 && Math.abs((all[index + 1] ?? 0) - 7.4) < 0.01);
    expect(between.length).toBeGreaterThan(0);
  });
});
