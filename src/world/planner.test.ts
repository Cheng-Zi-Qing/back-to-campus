import { describe, expect, it } from "vitest";
import { createPlanner } from "./planner";

const WHOLE = 0;

function planned(): Readonly<{ planner: ReturnType<typeof createPlanner>; seen: number[] }> {
  const planner = createPlanner();
  const seen: number[] = [];
  planner.plan({ middle: { x: 100, y: 0, z: 0 }, reach: 20, show: (meters) => seen.push(meters) });
  return { planner, seen };
}

describe("the planner", () => {
  it("tells every thing how far away its nearest side is, never less than nothing", () => {
    const { planner, seen } = planned();
    planner.follow({ x: 0, y: 0, z: 0 });
    planner.follow({ x: 95, y: 0, z: 0 });
    expect(seen).toEqual([80, WHOLE]);
  });

  it("counts height, for one who flies", () => {
    const { planner, seen } = planned();
    planner.follow({ x: 100, y: 300, z: 0 });
    expect(seen).toEqual([280]);
  });

  it("asks again only after some steps, or when something new stands there", () => {
    const { planner, seen } = planned();
    planner.follow({ x: 0, y: 0, z: 0 });
    planner.follow({ x: 1, y: 0, z: 0 });
    expect(seen).toHaveLength(1);
    planner.plan({ middle: { x: 0, y: 0, z: 0 }, reach: 1, show: () => undefined });
    planner.follow({ x: 1, y: 0, z: 0 });
    expect(seen).toHaveLength(2);
  });

  it("brings things nearer for a lens that enlarges", () => {
    const { planner, seen } = planned();
    planner.follow({ x: 0, y: 0, z: 0 });
    planner.follow({ x: 0, y: 0, z: 0 }, 0.5);
    expect(seen).toEqual([80, 40]);
  });

  it("shows everything whole for a measurement and plans again for the next picture", () => {
    const { planner, seen } = planned();
    planner.follow({ x: 0, y: 0, z: 0 });
    planner.showWhole();
    planner.follow({ x: 0, y: 0, z: 0 });
    expect(seen).toEqual([80, WHOLE, 80]);
  });
});
