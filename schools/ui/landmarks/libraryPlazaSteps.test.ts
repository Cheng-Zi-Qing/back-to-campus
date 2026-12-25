import { describe, expect, it } from "vitest";
import { isInsideRing } from "../../../src/world/rings";
import { libraryPlazaDecks, libraryPlazaWalls } from "./libraryPlazaSteps";

describe("steps south of Main Library", () => {
  it("has three wide flights between four planters", () => {
    expect(libraryPlazaWalls).toHaveLength(4);
    expect(libraryPlazaDecks).toHaveLength(3);
    for (const { width } of libraryPlazaDecks) expect(width).toBeCloseTo(4.4, 1);
  });

  it("leads from the plaza down to the walk without running into a planter", () => {
    for (const { points } of libraryPlazaDecks) {
      expect(points[0]?.y).toBeCloseTo(-12.1);
      expect(points.at(-1)?.y).toBeCloseTo(-13.66);
      expect(points.some(({ x, z }) => libraryPlazaWalls.some((ring) => isInsideRing(ring, x, z)))).toBe(false);
    }
  });
});
