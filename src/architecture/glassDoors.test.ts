import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { expect, it } from "vitest";
import { addGlassDoors, frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { requirePresent } from "../invariant";

it("puts no solid board behind the panes of a glass door, so a pane pushed back in depth never turns black", () => {
  const kit = createMeshKit<FacadeMaterial>();
  const frame = frameOf({ x: [0, 4], z: [0, 4] }, "south");
  addGlassDoors(kit, frame, { x: 2, floor: 0 });
  const bars = new Mesh(requirePresent(kit.build().get("door"), "door frame"), new MeshBasicMaterial());
  const seenAt = (x: number, y: number): boolean => new Raycaster(new Vector3(x, y, 9), new Vector3(0, 0, -1)).intersectObject(bars).length > 0;
  expect([seenAt(1.52, 1.5), seenAt(2.48, 1.5)]).toEqual([false, false]);
  expect([seenAt(2, 1.5), seenAt(1.08, 1.5), seenAt(2.92, 1.5), seenAt(1.52, 2.4), seenAt(1.52, 0.1)]).toEqual([true, true, true, true, true]);
});
