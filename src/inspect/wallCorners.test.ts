import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { addLowWall } from "../architecture/lowWall";
import type { FacadeMaterial } from "../architecture/facade";
import { addBox } from "../architecture/facade";
import { createMeshKit } from "../architecture/meshKit";
import { facadeFrame } from "../architecture/parts";
import { openCorners } from "./wallCorners";

type Piece = Readonly<{ name: string; geometry: BufferGeometry }>;

const [WEST, CORNER, SOUTH] = [{ x: -4, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 4 }];
const HIGH = 1;
const groundAt = (): number => 0;

function twoRuns(): readonly Piece[] {
  const kit = createMeshKit<FacadeMaterial>();
  for (const [from, to] of [[WEST, CORNER], [CORNER, SOUTH]] as const) {
    const frame = facadeFrame(from, to);
    addBox(kit, frame, "redBrick", { x: frame.width / 2, bottom: -1, top: HIGH, width: frame.width, back: -0.2, front: 0.2 });
  }
  return [...kit.build()].map(([name, geometry]) => ({ name, geometry }));
}

describe("corners of low walls", () => {
  it("reports two runs that only touch at their middle lines", () => {
    const found = openCorners(twoRuns(), groundAt);
    expect(found).toHaveLength(1);
    expect(Math.hypot(found[0]?.x ?? 9, found[0]?.z ?? 9)).toBeLessThan(0.4);
  });

  it("finds no gap in a wall laid as one run", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addLowWall(kit, { path: [WEST, CORNER, SOUTH], foot: -1, top: HIGH, wall: "redBrick", coping: "precast" });
    expect(openCorners([...kit.build()].map(([name, geometry]) => ({ name, geometry })), groundAt)).toEqual([]);
  });

  it("accepts a corner that a pier covers", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addBox(kit, facadeFrame({ x: -0.4, z: 0 }, { x: 0.4, z: 0 }), "precast", { x: 0.4, bottom: -1, top: HIGH, width: 0.8, back: -0.4, front: 0.4 });
    expect(openCorners([...twoRuns(), ...[...kit.build()].map(([name, geometry]) => ({ name, geometry }))], groundAt)).toEqual([]);
  });
});
