import { BoxGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { addPedestal, BALUSTRADE } from "./balustrade";
import { GRIME, withGrime } from "./grime";
import { createMeshKit } from "./meshKit";

const grimeOf = (geometry: BufferGeometry | undefined): number[] => Array.from(geometry?.getAttribute(GRIME).array ?? []);

describe("grime", () => {
  it("survives merging with parts that stay clean", () => {
    const kit = createMeshKit<"stone">();
    kit.add("stone", new BoxGeometry(1, 1, 1));
    kit.add("stone", withGrime(new BoxGeometry(1, 1, 1), () => 0.8), new Matrix4().makeTranslation(2, 0, 0));
    const grime = grimeOf(kit.build().get("stone"));
    expect(grime.slice(0, 36).every((value) => value === 0)).toBe(true);
    expect(grime.slice(36).every((value) => Math.abs(value - 0.8) < 1e-6)).toBe(true);
  });

  it("adds nothing to a material where every part is clean", () => {
    const kit = createMeshKit<"stone">();
    kit.add("stone", new BoxGeometry(1, 1, 1));
    expect(kit.build().get("stone")?.hasAttribute(GRIME)).toBe(false);
  });

  it("gathers under the coping of a pedestal and leaves its foot clean", () => {
    const kit = createMeshKit<"stone">();
    addPedestal((geometry, placement) => kit.add("stone", geometry, placement), { x: 0, y: 0, z: 0 }, 0);
    const stone = kit.build().get("stone");
    const position = stone?.getAttribute("position");
    const grime = grimeOf(stone);
    const between = (low: number, high: number): number[] => grime.filter((_, index) => { const y = position?.getY(index) ?? 0; return y >= low && y < high; });
    const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(mean(between(BALUSTRADE.height - 0.3, BALUSTRADE.height - 0.05))).toBeGreaterThan(0.4);
    expect(Math.max(...between(-0.1, BALUSTRADE.plinth - 0.01))).toBe(0);
  });
});
