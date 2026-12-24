import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addSunScreen, flareAt, mirrored } from "./sunScreens";

const frame = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const look = { slat: "zincPanel", backing: "door", edge: "paleMetal" } as const;

function reach(flare: number): number {
  const kit = createMeshKit<FacadeMaterial>();
  addSunScreen(kit, frame, { opening: { x: 5, bottom: 1, width: 1, height: 3 }, ...look, flare });
  const slats = kit.build().get("zincPanel");
  slats?.computeBoundingBox();
  const box = slats?.boundingBox;
  return box === undefined || box === null ? 0 : box.max.z - box.min.z;
}

describe("sun screens", () => {
  it("lies flat without a flare and swings out with one", () => {
    expect(reach(0)).toBeLessThan(0.1);
    expect(reach(0.6)).toBeGreaterThan(0.4);
  });

  it("swings out more the lower the slat", async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (a, b) => flareAt(Math.min(a, b), 0.6) <= flareAt(Math.max(a, b), 0.6)));
  });

  it("returns to the same place when mirrored twice", () => {
    const mirror = mirrored(45);
    const { from, to } = mirror(mirror({ from: 2, to: 3, bottom: 0, height: 1, screen: 2 }));
    expect([from, to]).toEqual([2, 3]);
  });
});
