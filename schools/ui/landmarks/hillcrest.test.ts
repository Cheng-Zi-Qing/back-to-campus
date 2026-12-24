import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildHillcrest } from "./hillcrest";
import { HILLCREST_ID, hillcrestWalls } from "./hillcrestPlan";

const map = JSON.parse(rawMap) as MapSummary;
const [halls, market] = buildHillcrest();
const isWalled = (x: number, z: number): boolean => hillcrestWalls.some((wall) => isInsideRing(wall, x, z));
const boundsOf = (parts: typeof halls, material: "redBrick" | "limestonePanel" | "paleMetal" | "verdigrisSteel"): Box3 => new Box3().setFromBufferAttribute(parts?.get(material)?.getAttribute("position") as never);

describe("Hillcrest Residence Hall", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === HILLCREST_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const parts of buildHillcrest()) for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("is as high as the scan found it", () => {
    expect(boundsOf(halls, "redBrick").max.y).toBeCloseTo(21.1, 1);
    expect(boundsOf(market, "redBrick").max.y).toBeCloseTo(13.9, 1);
  });

  it("puts the glazed dining hall on the river side, above a limestone base", () => {
    const glass = boundsOf(market, "verdigrisSteel");
    const base = boundsOf(market, "limestonePanel");
    expect(glass.max.x).toBeGreaterThan(-503.7);
    expect(base.max.y).toBeLessThan(-7.9);
    expect(base.min.y).toBeLessThan(-12.7);
  });

  it("keeps the two west courts and the walk along the river side open", () => {
    for (const [x, z] of [[-585, 190], [-585, 255], [-545, 190], [-500, 225], [-548, 260]] as const) expect(isWalled(x, z)).toBe(false);
    for (const [x, z] of [[-560, 190], [-585, 225], [-508, 225], [-520, 195], [-560, 290]] as const) expect(isWalled(x, z)).toBe(true);
  });
});
