import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { bayMiddles, buildHalsey, HALSEY_ID, HALSEY_LEVELS, halseyWalls } from "./halsey";
import { HALSEY_DOOR, HALSEY_MAIN, halseyDecks } from "./halseySteps";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === HALSEY_ID);
const parts = buildHalsey();

describe("Halsey Hall", () => {
  it("is marked as a crafted building on the map", () => {
    expect(hall?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("shows five tall windows under the gable, the middle one over the door", () => {
    const middles = bayMiddles(HALSEY_MAIN.x[1] - HALSEY_MAIN.x[0], 4.55);
    expect(middles).toHaveLength(5);
    expect(middles[2]).toBeCloseTo(HALSEY_DOOR.x);
  });

  it("ridges the roof near the height the laser measured", () => {
    const roof = requirePresent(parts.get("roof"), "roof").getAttribute("position");
    const ridge = (HALSEY_MAIN.x[0] + HALSEY_MAIN.x[1]) / 2;
    const highest = Math.max(...Array.from({ length: roof.count }, (_, vertex) => vertex).filter((vertex) => Math.abs(roof.getX(vertex) - ridge) < 1).map((vertex) => roof.getY(vertex)));
    expect(highest).toBeGreaterThan(HALSEY_LEVELS.peak - 0.1);
    expect(highest).toBeLessThan(HALSEY_LEVELS.peak + 0.5);
  });

  it("lets a walker climb to the front door from either side", () => {
    const [deck] = halseyDecks;
    const { points } = requirePresent(deck, "steps");
    expect(Math.max(...points.map(({ y }) => y))).toBe(HALSEY_DOOR.floor);
    expect(requirePresent(points[0], "west foot").y).toBeLessThan(requirePresent(points[3], "east foot").y);
    expect(points.some(({ x, z }) => halseyWalls.some((ring) => isInsideRing(ring, x, z)))).toBe(false);
  });
});
