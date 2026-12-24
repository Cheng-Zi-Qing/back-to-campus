import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building, MapSummary } from "../mapPackage";
import { isInsideRing } from "../rings";
import { planBuilding } from "./massing";
import { SURFACE_KEYS } from "./meshWriter";
import type { Corners, Writers } from "./meshWriter";
import { blocksWalkers, CANOPY_EDGE, lampSpots, SKYWALK_STOREY } from "./raised";
import { writeBuilding } from "./writeBuilding";

const { buildings, lines } = JSON.parse(rawMap) as Pick<MapSummary, "buildings" | "lines">;
const skywalk: Building = {
  id: 7, name: null, type: "skywalk", facade: "redBrick", ring: [[0, 0], [60, 0], [60, 4], [0, 4]], ground: 0, eaves: 10, roof: 10, isLandmark: false, isRoofMeasured: true, isOpenRoof: false,
  street: null, roofColor: null, isPitched: false, year: null, address: null, isUniversity: false, tiers: [], pillars: [[10, 1], [40, 1]],
};

function cornersOf(building: Building): Corners[] {
  const quads: Corners[] = [];
  const writers = Object.fromEntries(SURFACE_KEYS.map((key) => [key, { quad: (corners: Corners) => quads.push(corners), geometry: () => null }])) as unknown as Writers;
  writeBuilding(writers, planBuilding(building, () => building.ground), { detail: "near", roofAt: () => 0 });
  return quads;
}

describe("a covered skywalk", () => {
  it("hangs one storey below its roof instead of standing on the ground", () => {
    expect(planBuilding(skywalk, () => 0).masses[0]?.bottom).toBeCloseTo(10 - SKYWALK_STOREY);
  });

  it("leaves the way under it open apart from slim pillars", () => {
    const low = cornersOf(skywalk).filter((corners) => corners.some(([, y]) => y < 10 - SKYWALK_STOREY - 0.6));
    const widths = low.map((corners) => Math.max(...corners.map(([x]) => x)) - Math.min(...corners.map(([x]) => x)));
    expect(low.length).toBeGreaterThan(0);
    expect(Math.max(...widths)).toBeLessThan(1);
  });

  it("is closed from below", () => {
    expect(cornersOf(skywalk).some((corners) => corners.every(([, y]) => Math.abs(y - (10 - SKYWALK_STOREY)) < 1e-6))).toBe(true);
  });

  it("lets a walker pass below while other buildings do not", () => {
    expect(blocksWalkers(skywalk)).toBe(false);
    expect(blocksWalkers({ ...skywalk, type: "campus" })).toBe(true);
    expect(blocksWalkers({ ...skywalk, type: "shelter" })).toBe(false);
    expect(blocksWalkers({ ...skywalk, type: "canopy" })).toBe(false);
  });
});

describe("a driveway canopy", () => {
  const canopy: Building = { ...skywalk, type: "canopy", ring: [[0, 0], [20, 0], [20, 12], [0, 12]], eaves: 5, roof: 5, pillars: [[2, 2]] };

  it("is a thin slab high enough to drive under", () => {
    expect(planBuilding(canopy, () => 0).masses[0]?.bottom).toBeCloseTo(5 - CANOPY_EDGE);
    const broad = cornersOf(canopy).filter((corners) => Math.max(...corners.map(([x]) => x)) - Math.min(...corners.map(([x]) => x)) > 1);
    expect(Math.min(...broad.flatMap((corners) => corners.map(([, y]) => y)))).toBeGreaterThan(4.5);
  });

  it("spreads its lamps under the slab, away from the edge", () => {
    const spots = lampSpots(canopy.ring);
    expect(spots.length).toBe(15);
    expect(spots.every(({ x, z }) => x > 1 && x < 19 && z > 1 && z < 11)).toBe(true);
  });

  it("stands on the campus with at least two pillars each", () => {
    const canopies = buildings.filter(({ type }) => type === "canopy");
    expect(canopies.length).toBeGreaterThanOrEqual(8);
    expect(canopies.filter(({ pillars = [] }) => pillars.length < 2).map(({ id }) => id)).toEqual([]);
  });
});

describe("the skywalks of the campus", () => {
  const skywalks = buildings.filter(({ type }) => type === "skywalk");
  it("are known on the map and high enough to walk under", () => {
    expect(skywalks.length).toBeGreaterThanOrEqual(8);
    expect(skywalks.filter(({ eaves, ground }) => eaves - SKYWALK_STOREY - ground < 3).map(({ id }) => id)).toEqual([]);
  });

  it("stand on pillars inside their outline when they are long", () => {
    expect(skywalks.flatMap(({ pillars = [] }) => pillars).length).toBeGreaterThan(20);
    expect(skywalks.flatMap(({ ring, pillars = [] }) => pillars.filter(([x, z]) => !isInsideRing(ring, x, z)))).toEqual([]);
  });

  it("carry no second footbridge inside them", () => {
    const doubled = lines.filter(({ bridge, points }) => bridge && skywalks.some(({ ring }) => points.every(([x, z]) => isInsideRing(ring, x, z))));
    expect(doubled).toEqual([]);
  });
});
