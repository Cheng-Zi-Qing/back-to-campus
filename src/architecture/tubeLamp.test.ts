import { Box3 } from "three";
import { expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addTubeLamp } from "./tubeLamp";

it("stands on a plain metal foot and shines from the upper part only", () => {
  const kit = createMeshKit<FacadeMaterial>();
  addTubeLamp(kit, { x: 3, z: 4, ground: 1, high: 4 });
  const boxes = new Map([...kit.build()].map(([material, geometry]) => [material, new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never)]));
  expect(boxes.get("steel")?.min.y).toBeLessThan(1);
  expect(boxes.get("steel")?.max.y).toBeCloseTo(5);
  expect(boxes.get("opalGlobe")?.min.y).toBeGreaterThan(2.2);
  expect(boxes.get("opalGlobe")?.max.y).toBeLessThan(5);
  expect(((boxes.get("steel")?.min.x ?? 0) + (boxes.get("steel")?.max.x ?? 0)) / 2).toBeCloseTo(3, 1);
});
