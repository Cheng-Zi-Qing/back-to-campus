import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { createSeededRandom } from "../../random";
import type { Building, BuildingType } from "../mapPackage";
import { recipeFor } from "./recipe";
import { planWall, withDoor } from "./wallPlan";
import type { WallRow, WallSpan } from "./wallPlan";

const TYPES: readonly BuildingType[] = ["house", "apartment", "shop", "campus", "block", "garage", "shelter", "ramp", "church", "industrial", "stand", "venue"];
const FACADES = ["redBrick", "limestone", "darkBrick", "concrete"] as const;

type Example = Readonly<{ type: BuildingType; facade: Building["facade"]; id: number; size: number; height: number; isPitched: boolean; year: number | null }>;
const exampleOf = ({ type, facade, id, size, height, isPitched, year }: Example): Building => ({
  id, type, facade, isPitched, year, name: null, ring: [[0, 0], [size, 0], [size, size], [0, size]], ground: 0, eaves: height, roof: height,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: null, roofColor: null, address: null, isUniversity: false, tiers: [],
});
const plainExample = (type: BuildingType, height: number): Building => exampleOf({ type, height, facade: "redBrick", id: 7, size: 40, isPitched: false, year: null });

const building = fc.record({
  type: fc.constantFrom(...TYPES),
  facade: fc.constantFrom(...FACADES),
  id: fc.integer({ min: 1, max: 1e9 }),
  size: fc.double({ min: 4, max: 90, noNaN: true }),
  height: fc.double({ min: 2, max: 45, noNaN: true }),
  isPitched: fc.boolean(),
  year: fc.option(fc.integer({ min: 1840, max: 2026 })),
}).map(exampleOf);
const wall = fc.record({ length: fc.double({ min: 0.2, max: 120, noNaN: true }), slope: fc.double({ min: 0, max: 0.2, noNaN: true }), isStreet: fc.boolean() });

function overlaps(rows: readonly WallRow[], { length, top }: WallSpan): string[] {
  return rows.flatMap((row, index) => [
    ...(row.top <= row.bottom ? ["empty row"] : []),
    ...(row.top > top ? ["row above the wall"] : []),
    ...(index > 0 && row.bottom < (rows[index - 1]?.top ?? 0) ? ["rows overlap"] : []),
    ...row.openings.flatMap(({ left, right }, at) => [
      ...(left < -1e-6 || right > length + 1e-6 ? ["opening past the corner"] : []),
      ...(at > 0 && left < (row.openings[at - 1]?.right ?? 0) ? ["openings overlap"] : []),
    ]),
  ]);
}

describe("wall plan", () => {
  it("never lets openings overlap, leave the wall or sit in the ground", async () => {
    await fc.assert(fc.property(building, wall, (item, { length, slope, isStreet }) => {
      const recipe = recipeFor(item);
      const span: WallSpan = { length, bottom: 0, top: Math.min(item.eaves, recipe.tallest), isStreet, groundAt: (along) => along * slope };
      const rows = withDoor(planWall(recipe, span, createSeededRandom(item.id)), span);
      expect(overlaps(rows, span)).toEqual([]);
      const buried = rows.flatMap((row) => row.openings.filter(({ kind, right }) => kind !== "door" && span.groundAt(right) > row.bottom));
      expect(buried).toEqual([]);
    }));
  });

  it("stands the door on the ground outside it, uphill or down, with steps when the floor is higher", async () => {
    const recipe = recipeFor(plainExample("house", 6));
    const height = fc.double({ min: -2.5, max: 3, noNaN: true });
    await fc.assert(fc.property(height, (ground) => {
      const span: WallSpan = { length: 10, bottom: 0, top: 6.2, isStreet: true, groundAt: () => ground };
      const rows = withDoor(planWall(recipe, span, createSeededRandom(4)), span);
      const doors = rows.flatMap(({ openings }) => openings.filter(({ kind }) => kind === "door"));
      expect(doors).toHaveLength(1);
      const [door] = doors;
      expect(door?.foot?.bottom).toBeCloseTo(Math.max(0, ground) + 0.15, 6);
      expect(door?.foot?.drop).toBeCloseTo(Math.max(0, ground) + 0.15 - ground, 6);
    }));
  });

  it("fits a lower door under a low eave", () => {
    const span: WallSpan = { length: 10, bottom: 0, top: 2.3, isStreet: true, groundAt: () => -0.3 };
    const recipe = recipeFor(plainExample("house", 3));
    const [door] = withDoor(planWall(recipe, span, createSeededRandom(4)), span).flatMap(({ openings }) => openings.flatMap(({ foot }) => foot ?? []));
    expect(door?.top).toBeLessThanOrEqual(2.25);
    expect((door?.top ?? 0) - (door?.bottom ?? 0)).toBeGreaterThan(1.9);
  });

  it("raises shop glass and garage doors to the pavement in front", async () => {
    const pavement = fc.double({ min: -1, max: 2, noNaN: true });
    await fc.assert(fc.property(pavement, fc.constantFrom("shop", "garage"), (ground, type) => {
      const recipe = recipeFor(plainExample(type, 8));
      const span: WallSpan = { length: 12, bottom: 0, top: 8, isStreet: true, groundAt: (along) => ground + along * 0.02 };
      const [street] = planWall(recipe, span, createSeededRandom(4));
      expect(["shopWindow", "garageDoor"]).toContain(street?.openings[0]?.kind);
      expect(street?.bottom).toBeGreaterThanOrEqual(ground);
      expect(street?.bottom).toBeLessThan(Math.max(0, ground) + 1);
    }));
  });

  it("keeps windows out of the way of a door that reaches into the next storey", () => {
    const recipe = recipeFor(plainExample("house", 6));
    const span: WallSpan = { length: 10, bottom: 0, top: 6.2, isStreet: true, groundAt: () => 1.6 };
    const rows = withDoor(planWall(recipe, span, createSeededRandom(4)), span);
    const middle = rows.flatMap(({ bottom, top, openings }) => openings.filter(({ kind, left, right }) => kind === "window" && left < 5.7 && right > 4.3).map(() => [bottom, top] as const));
    expect(middle.filter(([bottom, top]) => bottom < 1.75 + 2.15 && top > 1.75)).toEqual([]);
  });

  it("gives the same building the same look every time", async () => {
    await fc.assert(fc.property(building, (item) => { expect(recipeFor(item)).toEqual(recipeFor(item)); }));
  });

  it("puts shop glass on the street side only", () => {
    const shop = plainExample("shop", 8);
    const kindsAt = (isStreet: boolean): Set<string> =>
      new Set(planWall(recipeFor(shop), { length: 12, bottom: 0, top: 8, isStreet, groundAt: () => 0 }, createSeededRandom(1)).flatMap((row) => row.openings.map(({ kind }) => kind)));
    expect(kindsAt(true).has("shopWindow")).toBe(true);
    expect(kindsAt(false).has("shopWindow")).toBe(false);
  });

  it("leaves arenas and stands without rows of windows", () => {
    for (const type of ["venue", "stand"] as const) {
      expect(planWall(recipeFor(plainExample(type, 26)), { length: 80, bottom: 0, top: 26, isStreet: true, groundAt: () => 0 }, createSeededRandom(1))).toEqual([]);
    }
  });
});

describe("the campus map", () => {
  const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };

  it("gives halls the size of a house the door and windows of a house, under their measured roof", () => {
    const named = (name: string): Building[] => buildings.filter((item) => item.name === name);
    const cottages = ["124 Grove St.", "128 Grove St.", "Health Protection Office", "Law Faculty Research"].flatMap(named);
    expect(cottages).toHaveLength(4);
    for (const cottage of cottages) {
      const { hasDoor, hasEntrance, window: look, isPitched } = recipeFor(cottage);
      expect({ hasDoor, hasEntrance, isPitched }).toEqual({ hasDoor: true, hasEntrance: false, isPitched: cottage.isPitched });
      expect(look.width).toBeLessThan(1.2);
    }
    expect(named("Calvin Hall").map((hall) => recipeFor(hall).hasEntrance)).toEqual([true]);
  });

  it("covers every building with a recipe and no single look dominates", () => {
    const looks = buildings.map((item) => { const { wall, tint, window: look } = recipeFor(item); return `${wall} ${tint} ${look.kind}`; });
    const counts = [...new Set(looks)].map((look) => looks.filter((other) => other === look).length);
    expect(looks).toHaveLength(buildings.length);
    expect(Math.max(...counts) / buildings.length).toBeLessThan(0.15);
  });
});
