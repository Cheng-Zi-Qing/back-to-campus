import { describe, expect, it } from "vitest";
import { brickEdgeAt, planBrickRoads } from "./brickRoads";
import { layAt, planPavingLay } from "./pavingLay";

const AREA = { west: -60, east: 60, north: -60, south: 60 };
const road = (surface: string | null, points: [number, number][] = [[-40, 0], [40, 0]]): Parameters<typeof planBrickRoads>[0][number] => ({ kind: "residential", surface, bridge: false, tunnel: false, width: 8, points });

describe("brick roads", () => {
  it.each(["bricks", "brick", "paving_stones", "sett"])("lays %s from edge to edge and stops there", (surface) => {
    const plan = planBrickRoads([road(surface)], AREA);
    expect(brickEdgeAt(plan, AREA, [0.5, 0.5])).toBeGreaterThan(3);
    expect(brickEdgeAt(plan, AREA, [0.5, 8.5])).toBeLessThan(0);
  });

  it.each(["asphalt", "concrete", null])("lays no bricks on %s", (surface) => {
    expect(brickEdgeAt(planBrickRoads([road(surface)], AREA), AREA, [0.5, 0.5])).toBeLessThan(0);
  });

  it("leaves sidewalks and bridges alone", () => {
    const plan = planBrickRoads([{ ...road("bricks"), kind: "footway" }, { ...road("bricks"), bridge: true }], AREA);
    expect(brickEdgeAt(plan, AREA, [0.5, 0.5])).toBeLessThan(0);
  });

  it("turns the courses with the street", () => {
    const lay = planPavingLay([road("bricks", [[-30, -30], [30, 30]])], AREA);
    expect(layAt(lay, AREA, [0.5, 0.5]).angle).toBeCloseTo(Math.PI / 4, 3);
  });
});
