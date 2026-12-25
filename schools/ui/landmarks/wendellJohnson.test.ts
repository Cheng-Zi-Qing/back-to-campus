import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildWendellJohnson, WENDELL_JOHNSON_ID, wendellJohnsonDecks, wendellJohnsonWalls } from "./wendellJohnson";
import { westStrips } from "./wendellJohnsonPlan";

const map = JSON.parse(rawMap) as MapSummary;
const building = map.buildings.find(({ id }) => id === WENDELL_JOHNSON_ID);

describe("Wendell Johnson Speech and Hearing Center", () => {
  it("stands on its mapped outline and as high as the scan", () => {
    const boxes = [...buildWendellJohnson().values()].map((geometry) => new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never));
    expect(boxes.reduce((sum, box) => sum.union(box), new Box3()).max.y).toBeCloseTo(19.1, 1);
    expect(building?.isLandmark).toBe(true);
    const [middleX, middleZ] = [-1160, 90];
    expect(wendellJohnsonWalls.some((ring) => isInsideRing(ring, middleX, middleZ))).toBe(true);
    expect(isInsideRing(building?.ring ?? [], middleX, middleZ)).toBe(true);
  });

  it("has 28 equal bays on the street side", () => {
    expect(westStrips).toHaveLength(28);
    const gaps = westStrips.slice(1).map(({ along }, index) => (westStrips[index]?.along ?? 0) - along);
    for (const gap of gaps) expect(gap).toBeCloseTo(2.23, 2);
  });

  it("lets one walk to the main door, up the east steps and onto the dock", () => {
    for (const { points } of wendellJohnsonDecks) for (const { x, z } of points) expect(wendellJohnsonWalls.some((ring) => isInsideRing(ring, x, z))).toBe(false);
  });
});
