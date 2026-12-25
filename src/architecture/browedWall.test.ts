import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { addBrowedWall, headOfBrow } from "./browedWall";
import type { BrowedWindow } from "./browedWall";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const LOOK = { wall: "redBrick", stone: "precast" } as const;
const wallWith = (windows: readonly BrowedWindow[]) => {
  const kit = createMeshKit<FacadeMaterial>();
  addBrowedWall(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { foot: 0, top: 6, ...LOOK, windows });
  return kit.build();
};
const boxOf = (parts: ReturnType<typeof wallWith>, material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(parts.get(material)?.getAttribute("position") as never);
const WINDOW: BrowedWindow = { x: 5, sill: 1, head: 4, width: 1.2, lights: 1, transom: 0.7, brow: "arch" };

describe("a brick wall whose windows have stone brows", () => {
  it("keeps the wall inside its height and leaves the window open", () => {
    const parts = wallWith([WINDOW]);
    const wall = boxOf(parts, "redBrick");
    expect([wall.min.y, wall.max.y]).toEqual([0, 6]);
    const spots = parts.get("redBrick")?.getAttribute("position");
    const isInHole = Array.from({ length: spots?.count ?? 0 }, (_, index) => new Vector3().fromBufferAttribute(spots as never, index)).some(({ x, y }) => Math.abs(x - 5) < 0.55 && y > 1.1 && y < 3.7);
    expect(isInHole).toBe(false);
  });

  it("puts the brow over the head of the window, wider than the window", () => {
    const stone = boxOf(wallWith([WINDOW]), "precast");
    expect(stone.max.y).toBeCloseTo(headOfBrow(WINDOW), 2);
    expect(stone.max.x - stone.min.x).toBeGreaterThan(WINDOW.width + 0.4);
  });

  it("gives a flat brow a straight top and a plain window none", () => {
    expect(headOfBrow({ ...WINDOW, brow: "flat" })).toBeGreaterThan(4.3);
    expect(headOfBrow({ ...WINDOW, brow: "none" })).toBe(4);
  });

  it("closes a keystone fan at one height and lets the glass lie deeper on request", () => {
    expect(headOfBrow({ ...WINDOW, brow: "keystone" })).toBeCloseTo(4.78);
    const kit = createMeshKit<FacadeMaterial>();
    addBrowedWall(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { foot: 0, top: 6, ...LOOK, reveal: 1, windows: [{ ...WINDOW, brow: "keystone" }] });
    const glass = boxOf(kit.build(), "glass");
    expect(Math.max(Math.abs(glass.min.z), Math.abs(glass.max.z))).toBeCloseTo(1);
  });

  it("divides a wide window into its lights", () => {
    const bars = (lights: number): number => wallWith([{ ...WINDOW, width: 2, lights }]).get("sash")?.getAttribute("position").count ?? 0;
    expect(bars(3)).toBeGreaterThan(bars(2));
  });
});
