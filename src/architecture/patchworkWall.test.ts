import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addPatchworkWall } from "./patchworkWall";
import type { PatchworkWall } from "./patchworkWall";

const frame = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const plain: PatchworkWall = { left: 0, right: 10, bottom: 0, top: 6, base: "redBrick", patches: [], openings: [], reveal: 0.2 };

function build(wall: PatchworkWall): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addPatchworkWall(kit, frame, wall);
  return kit.build();
}

function areaOf(geometry: BufferGeometry | undefined, counts: (normalZ: number) => boolean): number {
  if (geometry === undefined) return 0;
  const { array } = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  return Array.from({ length: array.length / 9 }, (_, triangle) => {
    if (!counts(Math.abs(normal.getZ(triangle * 3)))) return 0;
    const at = (corner: number): number[] => Array.from(array.slice(triangle * 9 + corner * 3, triangle * 9 + corner * 3 + 3));
    const [a, b, c] = [at(0), at(1), at(2)];
    const [ux, uy, uz] = [0, 1, 2].map((axis) => (b[axis] ?? 0) - (a[axis] ?? 0)) as [number, number, number];
    const [vx, vy, vz] = [0, 1, 2].map((axis) => (c[axis] ?? 0) - (a[axis] ?? 0)) as [number, number, number];
    return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }).reduce((sum, area) => sum + area, 0);
}
const faceArea = (geometry: BufferGeometry | undefined): number => areaOf(geometry, (z) => z > 0.9);
const revealArea = (geometry: BufferGeometry | undefined): number => areaOf(geometry, (z) => z < 0.1);

describe("a wall patched together from several materials", () => {
  it("covers a patch with its own material and the rest with the base", () => {
    const parts = build({ ...plain, patches: [{ left: 2, right: 5, bottom: 0, top: 2, material: "buffBrick" }] });
    expect(faceArea(parts.get("buffBrick"))).toBeCloseTo(6);
    expect(faceArea(parts.get("redBrick"))).toBeCloseTo(54);
  });

  it("lets a later patch cover an earlier one", () => {
    const parts = build({ ...plain, patches: [{ left: 0, right: 10, bottom: 0, top: 6, material: "buffBrick" }, { left: 0, right: 10, bottom: 0, top: 1, material: "limestonePanel" }] });
    expect(parts.get("redBrick")).toBeUndefined();
    expect(faceArea(parts.get("limestonePanel"))).toBeCloseTo(10);
  });

  it("cuts an opening through every material it crosses, with a reveal only around its rim", () => {
    const parts = build({ ...plain, patches: [{ left: 0, right: 10, bottom: 0, top: 3, material: "buffBrick" }], openings: [{ left: 4, right: 6, bottom: 2, top: 4 }] });
    expect(faceArea(parts.get("buffBrick"))).toBeCloseTo(28);
    expect(faceArea(parts.get("redBrick"))).toBeCloseTo(28);
    expect(revealArea(parts.get("buffBrick")) + revealArea(parts.get("redBrick"))).toBeCloseTo((2 + 2 + 2 + 2) * 0.2);
  });

  it("joins openings that touch into one, without a sheet between them", () => {
    const parts = build({ ...plain, openings: [{ left: 1, right: 9, bottom: 1, top: 3 }, { left: 4, right: 5, bottom: 1, top: 5 }] });
    expect(revealArea(parts.get("redBrick"))).toBeCloseTo((8 + 2 + 2 + 7 + 2 + 2 + 1) * 0.2);
  });

  it("leaves an opening that reaches the edge of the wall open there", () => {
    const parts = build({ ...plain, openings: [{ left: 4, right: 6, bottom: 0, top: 2 }] });
    expect(revealArea(parts.get("redBrick"))).toBeCloseTo((2 + 2 + 2) * 0.2);
  });
});
