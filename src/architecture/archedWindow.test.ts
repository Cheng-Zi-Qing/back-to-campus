import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addArchedWall, addArchedWindow, archOutline } from "./archedWindow";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { frameOn } from "./planFace";

const FACE = { side: "west", at: 10 } as const;
const OPENING = { from: 4, to: 5, bottom: 1, top: 3.5, rise: 0.5 } as const;

const cornersOf = (material: FacadeMaterial, build: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void): readonly (readonly [number, number, number])[] => {
  const kit = createMeshKit<FacadeMaterial>();
  build(kit);
  const position = kit.build().get(material)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0, position?.getZ(index) ?? 0] as const);
};

describe("an opening with a round head", () => {
  it("keeps every corner of its outline inside its own width and height", () => {
    fc.assert(
      fc.property(fc.double({ min: 0.4, max: 3, noNaN: true }), fc.double({ min: 0.1, max: 1, noNaN: true }), (width, share) => {
        const rise = (width / 2) * share;
        const outline = archOutline({ x: 0, bottom: 0, width, height: 3, rise });
        for (const [x, y] of outline) {
          expect(Math.abs(x)).toBeLessThanOrEqual(width / 2 + 1e-9);
          expect(y).toBeLessThanOrEqual(3 + 1e-9);
        }
        expect(Math.max(...outline.map(([, y]) => y))).toBeCloseTo(3, 6);
      }),
    );
  });

  it("is cut out of a wall at the place named on the plan, with sides going inward", () => {
    const corners = cornersOf("brick", (kit) => addArchedWall(kit, { face: FACE, from: 0, to: 12, foot: 0, top: 6, material: "brick", arches: [OPENING], reveal: 0.2 }));
    const inner = corners.filter(([x]) => Math.abs(x - 10.2) < 1e-6);
    expect(Math.min(...inner.map(([, , z]) => z))).toBeCloseTo(4);
    expect(Math.max(...inner.map(([, , z]) => z))).toBeCloseTo(5);
    expect(Math.max(...inner.map(([, y]) => y))).toBeCloseTo(3.5);
  });

  it("follows a wall whose top falls along its length", () => {
    const corners = cornersOf("brick", (kit) => addArchedWall(kit, { face: FACE, from: 0, to: 12, foot: 0, top: (along) => 6 - along / 6, material: "brick", arches: [OPENING] }));
    expect(Math.max(...corners.filter(([, , z]) => z < 0.01).map(([, y]) => y))).toBeCloseTo(6);
    expect(Math.max(...corners.filter(([, , z]) => z > 11.99).map(([, y]) => y))).toBeCloseTo(4);
  });

  it("holds glass and a frame that never leave the opening", () => {
    const window = { x: 4.5, bottom: 1, width: 1, height: 2.5, rise: 0.5, frame: "bronze", glass: "smokeGlass", rails: [2.6] } as const;
    for (const material of ["bronze", "smokeGlass"] as const) {
      const corners = cornersOf(material, (kit) => addArchedWindow(kit, frameOn(FACE), window));
      expect(corners.length).toBeGreaterThan(0);
      for (const [x, y, z] of corners) {
        expect(x).toBeGreaterThan(10);
        expect(y).toBeLessThanOrEqual(3.5 + 1e-6);
        expect(z).toBeGreaterThanOrEqual(4 - 1e-6);
        expect(z).toBeLessThanOrEqual(5 + 1e-6);
      }
    }
  });
});
