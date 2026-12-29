import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { coverWithGround, GROUND_STAND_IN } from "./groundCover";
import { createParts } from "./partMeshes";

describe("ground that belongs to a building", () => {
  const ground = new MeshStandardMaterial();
  const concrete = new MeshStandardMaterial();

  it("gets the very material of the campus ground, the rest of the building keeps its own", () => {
    const parts = createParts(new Map([["sageSheet", new BoxGeometry()], ["concrete", new BoxGeometry()]] as const), { sageSheet: GROUND_STAND_IN, concrete });
    coverWithGround(new Group().add(parts), ground);
    const materialOf = (name: string): unknown => (parts.getObjectByName(name) as Mesh).material;
    expect(materialOf("sageSheet")).toBe(ground);
    expect(materialOf("concrete")).not.toBe(ground);
  });
});
