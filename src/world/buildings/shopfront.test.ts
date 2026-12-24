import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planFascia, withShopDoors } from "./shopfront";
import type { WallRow, WallSpan } from "./wallPlan";

const glassRow = (panes: number, bottom: number): WallRow => ({
  bottom, top: bottom + 2.55,
  openings: Array.from({ length: panes }, (_, index) => ({ kind: "shopWindow" as const, left: 0.35 + index * 2.75, right: 2.75 + index * 2.75, blind: 0 })),
});
const spanOf = (panes: number, groundAt: WallSpan["groundAt"]): WallSpan => ({ length: panes * 2.75 + 0.35, bottom: 0, top: 9, isStreet: true, groundAt });

describe("shopfronts", () => {
  it("give every row of shop glass a door that stands on the pavement and overlaps nothing", async () => {
    const slope = fc.double({ min: -0.03, max: 0.03, noNaN: true });
    await fc.assert(fc.property(fc.integer({ min: 1, max: 24 }), slope, (panes, rise) => {
      const span = spanOf(panes, (along) => along * rise);
      const [row] = withShopDoors([glassRow(panes, Math.max(0, span.length * rise) + 0.45)], span);
      const openings = row?.openings ?? [];
      const doors = openings.filter(({ kind }) => kind === "shopDoor");
      expect(doors).toHaveLength(Math.ceil(panes / 5));
      for (const { left, right, foot } of doors) {
        const highest = Math.max(span.groundAt(left), span.groundAt(right));
        expect(foot?.bottom).toBeGreaterThanOrEqual(highest);
        expect((foot?.bottom ?? 9) - highest).toBeLessThan(0.1);
        expect((foot?.top ?? 0) - (foot?.bottom ?? 0)).toBeGreaterThan(1.9);
        expect(foot?.top).toBeLessThanOrEqual(row?.top ?? 0);
      }
      openings.slice(1).forEach(({ left }, index) => { expect(left).toBeGreaterThan(openings[index]?.right ?? 0); });
    }));
  });

  it("leave rows of ordinary windows alone", () => {
    const rows: WallRow[] = [{ bottom: 1, top: 2.5, openings: [{ kind: "window", left: 1, right: 2, blind: 0 }] }];
    expect(withShopDoors(rows, spanOf(3, () => 0))).toEqual(rows);
  });

  it("place the name band between the glass and the windows above", () => {
    const upstairs: WallRow = { bottom: 3.5, top: 5, openings: [{ kind: "window", left: 1, right: 2, blind: 0 }] };
    const band = planFascia([glassRow(3, 0.45), upstairs]);
    expect(band?.bottom).toBeGreaterThan(3);
    expect(band?.top).toBeLessThan(3.5);
    expect(planFascia([upstairs])).toBeNull();
  });
});
