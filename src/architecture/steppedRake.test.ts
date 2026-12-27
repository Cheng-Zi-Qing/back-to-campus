import { describe, expect, it } from "vitest";
import { frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSteppedRake } from "./steppedRake";

const frame = frameOf({ x: [0, 10], z: [0, 10] }, "south");
const slope = (x: number): number => 5 + x / 2;

function pointsOf(from: number, to: number, rakeAt = slope): readonly (readonly [number, number, number])[] {
  const kit = createMeshKit<FacadeMaterial>();
  addSteppedRake(kit, frame, { from, to, rakeAt, drop: 0.3, step: 0.2, out: 0.1, material: "redBrick" });
  const position = kit.build().get("redBrick")?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0, position?.getZ(index) ?? 0] as const);
}

describe("stepped brick under a gable", () => {
  it("fills the panel from side to side and stands out from the wall", () => {
    const points = pointsOf(1, 3);
    expect(Math.min(...points.map(([x]) => x))).toBeCloseTo(1);
    expect(Math.max(...points.map(([x]) => x))).toBeCloseTo(3);
    expect(Math.max(...points.map(([, , z]) => z))).toBeCloseTo(10.1);
  });

  it("follows the slope above and goes down in level steps below", () => {
    const points = pointsOf(1, 3);
    for (const [x, y] of points) expect(y).toBeLessThanOrEqual(slope(x) + 1e-6);
    const lower = new Set(points.filter(([x, y]) => y < slope(x) - 0.15).map(([, y]) => y.toFixed(3)));
    expect(lower.size).toBe(10);
  });

  it("goes over the ridge of a middle panel", () => {
    const points = pointsOf(4, 6, (x) => 8 - Math.abs(x - 5) / 2);
    expect(Math.max(...points.map(([, y]) => y))).toBeCloseTo(8);
  });
});
