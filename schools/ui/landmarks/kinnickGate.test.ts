import { Box3 } from "three";
import { BRICK } from "./kinnickShell";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { requirePresent } from "../../../src/invariant";
import { addSouthGate } from "./kinnickGate";

const kit = createMeshKit<FacadeMaterial>();
addSouthGate(kit);
const parts = kit.build();
const boxOf = (name: FacadeMaterial): Box3 => new Box3().setFromArray(Array.from(requirePresent(parts.get(name), name).getAttribute("position").array));

describe("the gate on the south plaza", () => {
  it("has four brick piers about 4 m high in front of the arches", () => {
    const { min, max } = boxOf(BRICK);
    expect((min.x + max.x) / 2).toBeCloseTo(-1242.3, 1);
    expect(max.x - min.x).toBeGreaterThan(7);
    expect(max.y - 8.5).toBeGreaterThan(3.8);
  });

  it("puts the two planters between the fence and the sidewalk", () => {
    const { min, max } = boxOf("rubbleStone");
    expect(min.z).toBeGreaterThan(462);
    expect(max.z).toBeLessThan(474);
  });
});
