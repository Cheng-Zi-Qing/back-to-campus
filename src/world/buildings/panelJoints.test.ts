import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planPanelJoints } from "./panelJoints";
import type { WallRow } from "./wallPlan";

const window = (left: number) => ({ kind: "window" as const, left, right: left + 2, blind: 0 });
const row = (bottom: number, lefts: readonly number[]): WallRow => ({ bottom, top: bottom + 2, openings: lefts.map(window) });
const wall = { length: 20, bottom: 0, top: 12, levels: [4, 8, 12], rows: [row(1, [3, 13]), row(5, [3, 8, 13]), row(9, [3, 8, 13])] };

describe("panel joints", () => {
  it("draws one level joint between storeys and none at the roof edge", () => {
    const level = planPanelJoints(wall).filter(({ left, right }) => left === 0 && right === 20);
    expect(level.map(({ bottom, top }) => (bottom + top) / 2)).toEqual([4, 8]);
  });

  it("draws an upright joint on both sides of every window column", () => {
    const upright = planPanelJoints(wall).filter(({ right, left }) => right - left < 1);
    expect(new Set(upright.map(({ left }) => left)).size).toBe(6);
  });

  it("never crosses an opening", async () => {
    await fc.assert(fc.property(fc.uniqueArray(fc.integer({ min: 0, max: 5 }), { maxLength: 6 }), (bays) => {
      const lefts = bays.sort((a, b) => a - b).map((bay) => 1 + bay * 3);
      const rows = [row(1, lefts.slice(1)), row(5, lefts)];
      const crossed = planPanelJoints({ ...wall, rows }).some((joint) => rows.some(({ bottom, top, openings }) =>
        openings.some(({ left, right }) => joint.left < right && joint.right > left && joint.bottom < top && joint.top > bottom)));
      expect(crossed).toBe(false);
    }));
  });

  it("has no upright joints on a wall without windows", () => {
    expect(planPanelJoints({ ...wall, rows: [] })).toHaveLength(2);
  });
});
