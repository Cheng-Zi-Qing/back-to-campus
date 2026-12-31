import { describe, expect, it } from "vitest";
import { readCraftedPlan, writeCraftedPlan } from "./craftedPlan";
import { NO_LANDMARKS } from "./schoolLandmarks";
import type { SchoolLandmarks } from "./schoolLandmarks";

const start = { x: 1000, z: -200, heading: 0, pitch: 0.04 };
const ringAt = (x: number, z: number): readonly (readonly [number, number])[] => [[x, z], [x + 1, z], [x + 1, z + 1]];
const school: SchoolLandmarks = {
  ...NO_LANDMARKS, start,
  decks: [{ points: [{ x: 0.1 + 0.2, y: 1, z: 2 }, { x: 3, y: 1, z: 2 }], width: 2, kind: "path", isFloor: true, edges: { left: "railing", right: "none" } }],
  walls: [ringAt(1010, -200), ringAt(0, 0)],
  rails: [{ ring: ringAt(1010, -190), level: 3 }, { ring: ringAt(0, 0), level: 3 }],
  ownedAreas: [ringAt(5, 5)],
  withOwnRoof: new Set([7, -3]),
  withOwnWalls: new Set([9]),
};
const through = (landmarks: SchoolLandmarks) => readCraftedPlan(JSON.parse(writeCraftedPlan(landmarks)));

describe("what the first view needs to know of the crafted buildings", () => {
  it("comes back exactly as the school wrote it", () => {
    const { decks, ownedAreas, withOwnRoof, withOwnWalls, start: read } = through(school);
    expect({ decks, ownedAreas, withOwnRoof, withOwnWalls, start: read }).toEqual({ decks: school.decks, ownedAreas: school.ownedAreas, withOwnRoof: school.withOwnRoof, withOwnWalls: school.withOwnWalls, start });
  });

  it("keeps every wall, since walls also say what is indoors, but railings only near the start", () => {
    const { walls, rails } = through(school);
    expect(walls).toEqual(school.walls);
    expect(rails).toEqual([{ ring: ringAt(1010, -190), level: 3 }]);
  });

  it("refuses a school that does not say where a visit starts", () => {
    expect(() => writeCraftedPlan(NO_LANDMARKS)).toThrow("craftedPlan.noStart");
  });

  it("refuses a file that is not such a plan", () => {
    expect(() => readCraftedPlan({ decks: [{}] })).toThrow();
  });
});
