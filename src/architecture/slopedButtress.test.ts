import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addSlopedButtress, buttressRing } from "./slopedButtress";
import type { SlopedButtress } from "./slopedButtress";

const FRAME = facadeFrame({ x: 0, z: 0 }, { x: -20, z: 0 });
const BUTTRESS: SlopedButtress = { x: 10, foot: 0, top: 9, tip: 2, half: 0.8, run: 0.5, shoulder: 0.5, block: { top: 4, half: 2.5, out: 5, spread: 0.6 } };

const pointsOf = (buttress: SlopedButtress) => {
  const kit = createMeshKit<FacadeMaterial>();
  addSlopedButtress(kit, FRAME, buttress);
  const position = requirePresent(kit.build().get("precast"), "precast").getAttribute("position");
  const inFrame = FRAME.matrix.clone().invert();
  return Array.from({ length: position.count }, (_, vertex) => {
    const [x, y, z] = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)];
    const e = inFrame.elements;
    return { y, out: (e[2] ?? 0) * x + (e[6] ?? 0) * y + (e[10] ?? 0) * z + (e[14] ?? 0) };
  });
};

describe("a sloped buttress", () => {
  it("stands further out at the foot than at the top", () => {
    const points = pointsOf({ ...BUTTRESS, block: null });
    const reach = (from: number, to: number): number => Math.max(...points.filter(({ y }) => y >= from && y <= to).map(({ out }) => out));
    expect(reach(8, 9)).toBeCloseTo(2, 3);
    expect(reach(0, 0.1)).toBeCloseTo(2 + 0.5 * 8.5, 3);
  });

  it("keeps the drain out of the block it stands on", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlopedButtress(kit, FRAME, BUTTRESS);
    expect(requirePresent(kit.build().get("darkRoof"), "drain").getAttribute("position").getY(0)).toBeGreaterThanOrEqual(4);
  });

  it("closes the ground it covers for the walker", () => {
    const ring = buttressRing(FRAME, BUTTRESS);
    expect(Math.max(...ring.map(([x]) => x)) - Math.min(...ring.map(([x]) => x))).toBeCloseTo(6.2, 3);
    expect(Math.max(...ring.map(([, z]) => z)) - Math.min(...ring.map(([, z]) => z))).toBeCloseTo(6.25, 3);
  });
});
