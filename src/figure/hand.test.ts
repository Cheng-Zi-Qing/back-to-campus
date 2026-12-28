import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { grown } from "./flesh";
import type { Limb } from "./flesh";
import { hand } from "./hand";

const RADIUS = 0.009;
const bead = (y: number) => ({ at: new Vector3(0, y, 0), radius: RADIUS });
const SKIN = 0xc68e6c;

const cornersOf = (side: "left" | "right"): readonly Vector3[] => {
  const places = hand(side, { skin: SKIN }, () => [[`${side}Hand`, 1]]).getAttribute("position");
  return Array.from({ length: places.count }, (_, index) => new Vector3().fromBufferAttribute(places, index));
};

describe("the hand", () => {
  it("does not swell where two bones of one finger meet", () => {
    const limbs: readonly Limb[] = [[bead(0.05), bead(0)], [bead(0), bead(-0.05)]];
    const depth = grown([{ limbs, melts: 0 }], 0.006);
    expect(depth(new Vector3(RADIUS, 0, 0))).toBeCloseTo(depth(new Vector3(RADIUS, 0.025, 0)), 5);
  });

  it("is one closed skin, so no finger is stuck on", () => {
    const shape = hand("right", { skin: SKIN }, () => [["rightHand", 1]]);
    const [places, order] = [shape.getAttribute("position"), shape.getIndex()];
    const nameOf = (index: number): string => [places.getX(index), places.getY(index), places.getZ(index)].map((value) => value.toFixed(6)).join();
    const parent = new Map<string, string>();
    const rootOf = (name: string): string => {
      let root = name;
      while ((parent.get(root) ?? root) !== root) root = parent.get(root) ?? root;
      return root;
    };
    const corners = Array.from({ length: order?.count ?? places.count }, (_, index) => nameOf(order?.getX(index) ?? index));
    corners.forEach((name) => parent.set(name, name));
    corners.forEach((name, index) => { if (index % 3 > 0) parent.set(rootOf(name), rootOf(corners[index - 1] ?? name)); });
    expect(new Set([...parent.keys()].map(rootOf)).size).toBe(1);
  });

  it("is mirrored from one side to the other", () => {
    const [left, right] = [cornersOf("left"), cornersOf("right")];
    left.forEach((place, index) => expect(place.x).toBeCloseTo(-(right[index]?.x ?? 0), 6));
  });
});
