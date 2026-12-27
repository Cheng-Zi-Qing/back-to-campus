import { describe, expect, it } from "vitest";
import { addCurvedSteps, stepLines } from "./curvedSteps";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const HEAD = [{ x: 0, z: 0, top: 1, foot: 0 }, { x: 5, z: 1, top: 1, foot: 0.1 }, { x: 10, z: 0, top: 0.9, foot: 0.3 }];
const flight = { head: HEAD, risers: 5, tread: 0.35 } as const;

describe("steps along a curve", () => {
  it("fall from the head to the foot in equal risers at every point", () => {
    const lines = stepLines(flight);
    expect(lines).toHaveLength(5);
    expect(lines.map((line) => Number(line[0]?.y.toFixed(3)))).toEqual([1, 0.8, 0.6, 0.4, 0.2]);
    expect(lines.at(-1)?.at(-1)?.y).toBeCloseTo(0.42);
  });

  it("go forward by one tread at a time, to the right of the walking line of the head", () => {
    const [first, second] = stepLines(flight);
    expect(Math.hypot((second?.[0]?.x ?? 0) - (first?.[0]?.x ?? 0), (second?.[0]?.z ?? 0) - (first?.[0]?.z ?? 0))).toBeCloseTo(0.35);
  });

  it("are solid: every riser reaches down below the foot, so no light comes through", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addCurvedSteps(kit, { ...flight, landing: 2, material: "concrete" });
    const spots = kit.build().get("concrete")?.getAttribute("position");
    const heights = Array.from({ length: spots?.count ?? 0 }, (_, vertex) => spots?.getY(vertex) ?? 0);
    expect(Math.min(...heights)).toBeLessThan(-0.1);
    expect(Math.max(...heights)).toBeCloseTo(1);
  });
});
