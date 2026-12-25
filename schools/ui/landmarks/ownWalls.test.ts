import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { landmarks } from "./index";

const map = JSON.parse(rawMap) as MapSummary;
const isGroundDeck = (points: readonly Readonly<{ y: number }>[], ground: number): boolean => points.some(({ y }) => y < ground + 6);

describe("buildings made by hand", () => {
  it("do not block their own porches and steps with the mapped outline", () => {
    const blocked = map.buildings
      .filter(({ id, isOpenRoof }) => landmarks.withOwnRoof.has(id) && !landmarks.withOwnWalls.has(id) && !isOpenRoof)
      .filter(({ ring, ground }) => landmarks.decks.some(({ points }) => isGroundDeck(points, ground) && points.some(({ x, z }) => isInsideRing(ring, x, z))));
    expect(blocked.map(({ name }) => name)).toEqual([]);
  });
});
