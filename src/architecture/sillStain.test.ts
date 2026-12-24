import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { GRIME } from "./grime";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addSillStain } from "./sillStain";

describe("the dark run-off under a ledge", () => {
  const kit = createMeshKit<FacadeMaterial>();
  addSillStain(kit, facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 }), { x: 5, width: 2, top: 4, drop: 0.8, strength: 0.6, material: "smoothStone" });
  const part = requirePresent(kit.build().get("smoothStone"), "stain");
  const [position, grime] = [part.getAttribute("position"), part.getAttribute(GRIME)];
  const at = (level: number): number[] => Array.from({ length: position.count }, (_, index) => index).filter((index) => Math.abs(position.getY(index) - level) < 0.001).map((index) => grime.getX(index));

  it("is darkest right under the ledge and gone where it ends", () => {
    expect(at(4).every((amount) => Math.abs(amount - 0.6) < 0.001)).toBe(true);
    expect(at(3.2).every((amount) => amount === 0)).toBe(true);
  });

  it("lies on the wall without touching it", () => {
    const depths = Array.from({ length: position.count }, (_, index) => Math.abs(position.getZ(index)));
    expect(Math.min(...depths)).toBeGreaterThan(0.005);
    expect(Math.max(...depths)).toBeLessThan(0.03);
  });
});
