import type { BufferGeometry } from "three";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addProfileSolid } from "./profileSolid";
import type { ProfileSolid } from "./profileSolid";

const RAMP: ProfileSolid = { along: "x", across: [2, 5], profile: [[0, 1], [4, 1], [8, 3]], foot: 0, material: "concrete" };

function volumeOf(solid: ProfileSolid): number {
  const kit = createMeshKit<FacadeMaterial>();
  addProfileSolid(kit, solid);
  const { array } = (kit.build().get("concrete") as BufferGeometry).getAttribute("position");
  const corner = (index: number): Vector3 => new Vector3(array[index * 3], array[index * 3 + 1], array[index * 3 + 2]);
  return Array.from({ length: array.length / 9 }, (_, triangle) => corner(triangle * 3).dot(corner(triangle * 3 + 1).cross(corner(triangle * 3 + 2))) / 6).reduce((sum, part) => sum + part, 0);
}

describe("a solid whose top follows a line", () => {
  it.each(["x", "z"] as const)("is closed and faces outward when it runs along %s", (along) => {
    expect(volumeOf({ ...RAMP, along })).toBeCloseTo((4 + 8) * 3);
  });
});
