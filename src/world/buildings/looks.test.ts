import { requirePresent } from "../../invariant";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { surfaceTint, WINDOW_LOOKS, withMutedBrick } from "./looks";
import { recipeFor } from "./recipe";
import { planBuilding } from "./massing";
import { floorLevels, planWall } from "./wallPlan";

const hall = (extra: Partial<Building>): Building => ({
  id: 5, type: "campus", facade: "redBrick", isPitched: false, year: 1968, name: "Hall", ring: [[0, 0], [40, 0], [40, 20], [0, 20]], ground: 0, eaves: 30, roof: 30,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: null, roofColor: null, address: null, isUniversity: true, tiers: [], ...extra,
});
const kinds = Object.keys(WINDOW_LOOKS) as (keyof typeof WINDOW_LOOKS)[];

describe("photographed looks", () => {
  it("overrides the default wall, colour and windows", () => {
    const recipe = recipeFor(hall({ look: { wall: "metal", tint: "#8d959c", windows: "band" } }));
    expect(recipe).toMatchObject({ wall: "metal", tint: surfaceTint("#8d959c"), window: { kind: "band" } });
  });

  it("gives a sloped roof the steepness that was measured", async () => {
    const steepness = fc.double({ min: 0.12, max: 1.6, noNaN: true });
    await fc.assert(fc.property(steepness, fc.constantFrom("house", "apartment", "campus", "garage"), (roofPitch, type) => {
      expect(recipeFor(hall({ type, isPitched: true, roofPitch })).pitch).toBe(roofPitch);
    }));
    expect(recipeFor(hall({ isPitched: true, roofPitch: null })).pitch).toBe(recipeFor(hall({ isPitched: true })).pitch);
  });

  it("darkens a sunlit photo colour so the scene does not light it twice", () => {
    expect(surfaceTint("#ff8000")).toBe("#cc6600");
  });

  it("mutes brick, which the light makes redder than it is, and nothing else", () => {
    const siding = recipeFor(hall({ look: { wall: "siding", tint: "#802010", windows: "sash" } }));
    expect(withMutedBrick(siding)).toEqual(siding);
    const spread = (color: string): number => Number.parseInt(color.slice(1, 3), 16) - Number.parseInt(color.slice(5, 7), 16);
    expect(spread(withMutedBrick({ ...siding, wall: "brick" }).tint)).toBeLessThan(spread(siding.tint) * 0.6);
  });

  it("leaves buildings without a photo as they were", () => {
    expect(recipeFor(hall({ look: null }))).toEqual(recipeFor(hall({})));
  });

  it("keeps the porch and roof of a house and changes only its walls", () => {
    const plain = recipeFor(hall({ type: "house" }));
    const painted = recipeFor(hall({ type: "house", look: { wall: "siding", tint: "#2f6b50", windows: "sash" } }));
    expect(painted).toEqual({ ...plain, wall: "siding", tint: surfaceTint("#2f6b50") });
  });

  const wall = { length: 41, bottom: 0, top: 30, isStreet: false, groundAt: () => -5 };
  const looking = (windows: "band" | "strip") => recipeFor(hall({ look: { wall: "brick", tint: "#8a4a3c", windows } }));

  it("runs strip windows from floor to floor without a break", () => {
    const rows = planWall(looking("strip"), wall, () => 0.9);
    expect(rows.length).toBeGreaterThan(5);
    for (const [index, row] of rows.slice(1).entries()) expect(row.bottom).toBeCloseTo(rows[index]?.top ?? Number.NaN, 5);
  });

  it.each([["high", [2]], ["hall", [1, 2]]] as const)("keeps %s windows off the lower storeys", (windows, storeys) => {
    const recipe = { ...recipeFor(hall({ look: { wall: "brick", tint: "#8a4a3c", windows } })), floorMeters: 4 };
    expect(planWall(recipe, { ...wall, top: 12 }, () => 0.9).map(({ bottom }) => Math.floor(bottom / 4))).toEqual(storeys);
  });

  it("joins band windows into one line", () => {
    const openings = planWall(looking("band"), wall, () => 0.9)[0]?.openings ?? [];
    for (const [index, { left }] of openings.slice(1).entries()) expect(left - (openings[index]?.right ?? 0)).toBeLessThan(0.3);
  });

  it("sets narrow windows a meter and a half apart, taller than wide", () => {
    const [first] = planWall(recipeFor(hall({ look: { wall: "concrete", tint: "#a19a8c", windows: "narrow" } })), wall, () => 0.9);
    const { openings, top, bottom } = requirePresent(first, "a row of windows");
    const [one, two] = [requirePresent(openings[0], "the first window"), requirePresent(openings[1], "the second window")];
    expect(two.left - one.left).toBeLessThan(1.6);
    expect(top - bottom).toBeGreaterThan(2 * (one.right - one.left));
  });

  it("covers a glazed wall with glass from corner to corner and floor to floor", () => {
    const rows = planWall(recipeFor(hall({ look: { wall: "metal", tint: "#55707a", windows: "glazed" } })), wall, () => 0.1);
    const glass = rows.reduce((sum, { bottom, top, openings }) => sum + openings.reduce((wide, { left, right }) => wide + right - left, 0) * (top - bottom), 0);
    expect(glass / (wall.length * (wall.top - wall.bottom))).toBeGreaterThan(0.85);
    expect(rows.flatMap(({ openings }) => openings).every(({ blind }) => blind === 0)).toBe(true);
  });

  it("spaces the windows as photographed", () => {
    const spaced = recipeFor(hall({ look: { wall: "concrete", tint: "#b5a999", windows: "punched", bayMeters: 5, panelJoints: "#6f675c" } }));
    expect(spaced).toMatchObject({ bayMeters: 5, panelJoints: surfaceTint("#6f675c") });
    expect(planWall(spaced, wall, () => 0.9)[0]?.openings).toHaveLength(8);
  });

  it("keeps the wall of the ground floor off the parts that stand on a roof", () => {
    const upper = { ring: [[5, 5], [35, 5], [35, 15], [5, 15]] as Building["ring"], base: 8, top: 30 };
    const { masses } = planBuilding(hall({ eaves: 8, tiers: [upper], look: { wall: "concrete", tint: "#a19a8c", windows: "narrow", lowerWall: { tint: "#3f4544", meters: 3.2 } } }), () => 0);
    expect(masses.map(({ recipe }) => recipe.lowerWall !== undefined)).toEqual([true, false]);
  });

  it("uses the measured storey height", () => {
    const recipe = recipeFor(hall({ floorMeters: 3, look: { wall: "brick", tint: "#8a4a3c", windows: "punched" } }));
    expect(planWall(recipe, wall, () => 0.9)).toHaveLength(10);
    expect(floorLevels(recipe, 0, 30)).toHaveLength(10);
  });

  it("gives the base its own wall only when a taller part stands on it", () => {
    const look = { wall: "brick", tint: "#8a4a3c", windows: "small", base: { wall: "stone", tint: "#c0b090", windows: "band" } } as const;
    const wallsOf = (tiers: Building["tiers"]): string[] => planBuilding(hall({ look, tiers, eaves: 6 }), () => 0).masses.map(({ recipe }) => recipe.wall);
    expect(wallsOf([{ ring: [[2, 2], [30, 2], [30, 18], [2, 18]], base: 6, top: 30 }])).toEqual(["stone", "brick"]);
    expect(wallsOf([])).toEqual(["brick"]);
  });

  const notched: Building["ring"] = [[0, 0], [40, 0], [40, 30], [0, 30], [0, 20], [12, 20], [12, 10], [0, 10]];
  const glassToTheWest = { facing: ["west" as const], isOutermost: true, wall: "metal" as const, tint: "#55707a", windows: "glazed" as const };
  const westWalls = (extra: Partial<Building>) => planBuilding(hall({ ring: notched, look: { wall: "brick", tint: "#8a4a3c", windows: "small", sides: [glassToTheWest] }, ...extra }), () => 0).masses
    .flatMap(({ sides }) => sides).filter(({ from, to }) => from.x === to.x && from.x < 40).map(({ from, recipe }) => [from.x, recipe.wall]);

  it("gives the outermost walls on one side their own surface and leaves the recess alone", () => {
    expect(westWalls({}).sort()).toEqual([[0, "metal"], [0, "metal"], [12, "brick"]]);
  });

  it("does not take a set-back upper part for the outer edge of the building", () => {
    const upper = { ring: [[15, 5], [35, 5], [35, 25], [15, 25]] as Building["ring"], base: 20, top: 30 };
    expect(westWalls({ eaves: 20, tiers: [upper] }).filter(([x]) => x === 15)).toEqual([[15, "brick"]]);
  });

  it("matches walls to the nearest compass side whichever way the building is turned", async () => {
    await fc.assert(fc.property(fc.double({ min: -0.7, max: 0.7, noNaN: true }), (turn) => {
      const ring = ([[-20, -10], [20, -10], [20, 10], [-20, 10]] as const).map(([x, z]): [number, number] => [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)]);
      const look: NonNullable<Building["look"]> = { wall: "brick", tint: "#8a4a3c", windows: "small", sides: [{ facing: ["east", "west"], wall: "stone", tint: "#c0b090", windows: "few" }] };
      const stone = planBuilding(hall({ ring, look }), () => 0).masses[0]?.sides.filter(({ recipe }) => recipe.wall === "stone") ?? [];
      expect(stone.map(({ from, to }) => Math.round(Math.hypot(from.x - to.x, from.z - to.z)))).toEqual([20, 20]);
    }));
  });

  it("fits every window pattern between floors and bays", async () => {
    await fc.assert(fc.property(fc.constantFrom(...kinds), (windows) => {
      const { window, floorMeters, bayMeters } = recipeFor(hall({ look: { wall: "brick", tint: "#8a4a3c", windows } }));
      expect(window.sill + window.height).toBeLessThan(floorMeters);
      expect(window.width).toBeLessThan(bayMeters);
    }));
  });
});

describe("a brick hall nobody has matched to a photo", () => {
  it("is still red once muted, close to the median brick of the directory photos", () => {
    const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => Number.parseInt(recipeFor(hall({ facade: "redBrick", look: null })).tint.slice(start, start + 2), 16));
    expect(red / green).toBeGreaterThan(1.25);
    expect(red - blue).toBeGreaterThan(26);
  });
});
