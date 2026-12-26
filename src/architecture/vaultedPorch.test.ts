import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addVaultedPorch, vaultHeightAt } from "./vaultedPorch";
import type { VaultedPorch } from "./vaultedPorch";

const PORCH: VaultedPorch = {
  floor: 0, foot: -1, vault: { from: 0, to: 9, spring: 2.6, crown: 3.6, back: -4, front: 0 },
  slab: { x: 1.4, top: 4.7, back: -3, front: 0.1 }, pier: { x: 7.4, top: 3.9, back: -2, front: -0.4 },
  doors: { from: 1.8, to: 8.4, back: -4 }, curtainFrame: "bronze",
};
const frame = facadeFrame({ x: 9, z: 0 }, { x: 0, z: 0 });
const boxOf = (geometry: BufferGeometry | undefined): Box3 => new Box3().setFromBufferAttribute(geometry?.getAttribute("position") as never);

describe("a porch under a shallow metal vault", () => {
  it("rises from both springs to the crown in the middle", () => {
    expect(vaultHeightAt(PORCH.vault, 0)).toBeCloseTo(2.6, 5);
    expect(vaultHeightAt(PORCH.vault, 9)).toBeCloseTo(2.6, 5);
    expect(vaultHeightAt(PORCH.vault, 4.5)).toBeCloseTo(3.6, 5);
  });

  it("takes the width of a pier that was measured", () => {
    const widthOf = (pier: VaultedPorch["pier"]): number => {
      const kit = createMeshKit<FacadeMaterial>();
      addVaultedPorch(kit, frame, { ...PORCH, slab: { ...PORCH.slab, x: pier.x }, pier });
      const box = boxOf(kit.build().get("sandPrecast"));
      return box.max.x - box.min.x;
    };
    expect(widthOf({ ...PORCH.pier, wide: 2 })).toBeCloseTo(2, 5);
    expect(widthOf(PORCH.pier)).toBeCloseTo(1.35, 5);
  });

  it("stands on the ground with its slab above the vault and keeps the way to the doors open", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addVaultedPorch(kit, frame, PORCH);
    const parts = kit.build();
    expect(boxOf(parts.get("sandPrecast")).min.y).toBe(-1);
    expect(boxOf(parts.get("sandPrecast")).max.y).toBeCloseTo(4.7, 5);
    expect(boxOf(parts.get("lightMetal")).max.y).toBeCloseTo(3.6, 2);
    expect(boxOf(parts.get("curtainGlass")).min.y).toBeGreaterThanOrEqual(0);
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });
});
