import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addWaveWall, wavePath } from "./waveWall";

const PATH = [{ x: 0, z: 0, high: 0 }, { x: 4, z: 1, high: 0.9 }, { x: 8, z: 0, high: 0.1 }];
const boxOf = (material: FacadeMaterial, build: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  build(kit);
  return new Box3().setFromBufferAttribute(kit.build().get(material)?.getAttribute("position") as never);
};

describe("low garden wall with a rising and falling top", () => {
  it("passes through every given point at its height", () => {
    const line = wavePath(PATH);
    for (const { x, z, high } of PATH) expect(line.some((spot) => Math.hypot(spot.x - x, spot.z - z, spot.high - high) < 1e-6)).toBe(true);
  });

  it("has no kinks: neighboring points are close together", () => {
    const line = wavePath(PATH);
    for (const [index, spot] of line.slice(1).entries()) expect(Math.hypot(spot.x - (line[index]?.x ?? 0), spot.z - (line[index]?.z ?? 0))).toBeLessThan(0.75);
  });

  it("follows the ground and keeps its foot below it", () => {
    const { min, max } = boxOf("concrete", (kit) => addWaveWall(kit, { path: PATH, groundAt: (x) => x / 10, thick: 0.2, material: "concrete" }));
    expect(min.y).toBeLessThan(-0.15);
    expect(max.y).toBeGreaterThan(1.25);
    expect(max.y).toBeLessThan(1.45);
  });

  it("stands clear of the ground when it is the seat of a bench", () => {
    const { min } = boxOf("concrete", (kit) => addWaveWall(kit, { path: PATH.map((spot) => ({ ...spot, high: 0.45 })), groundAt: () => 2, thick: 0.5, material: "concrete", clear: 0.1 }));
    expect(min.y).toBeCloseTo(2.1, 1);
  });
});
