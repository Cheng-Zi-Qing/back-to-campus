import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { addDomedTurret, addLoft, addShield, addSteppedCorbel, cantedOutline, octagonAt } from "./collegiateGothic";
import { createMeshKit } from "./meshKit";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame } from "./parts";

const kitOf = (): Kit => createMeshKit<FacadeMaterial>();
const eastWall = facadeFrame({ x: 0, z: 0 }, { x: 0, z: 10 });
const boxOf = (kit: Kit, material: FacadeMaterial) => {
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox ?? undefined;
};

describe("collegiate gothic stonework", () => {
  it("turns the walls of a loft outward", () => {
    const kit = kitOf();
    const outline = octagonAt({ x: 5, z: -3 }, 2);
    addLoft(kit, { lower: outline, upper: outline, bottom: 0, top: 4, material: "brick" });
    const geometry = kit.build().get("brick");
    const [position, normal] = [geometry?.getAttribute("position"), geometry?.getAttribute("normal")];
    const inward = Array.from({ length: position?.count ?? 0 }, (_, index) => index)
      .filter((index) => Math.abs(normal?.getY(index) ?? 0) < 0.5)
      .filter((index) => ((position?.getX(index) ?? 0) - 5) * (normal?.getX(index) ?? 0) + ((position?.getZ(index) ?? 0) + 3) * (normal?.getZ(index) ?? 0) <= 0);
    expect(inward).toEqual([]);
  });

  it("tops a turret with a dome that ends exactly at its tip", async () => {
    await fc.assert(fc.property(fc.double({ min: 0.5, max: 3, noNaN: true }), fc.double({ min: 1, max: 6, noNaN: true }), (radius, dome) => {
      const kit = kitOf();
      addDomedTurret(kit, { center: { x: 0, z: 0 }, radius, foot: 0, courses: [4], neck: 10, crown: 12, tip: 12 + dome, stone: "brick", trim: "buffTrim", cap: "copper" });
      expect(boxOf(kit, "copper")?.max.y).toBeCloseTo(12 + dome, 4);
      expect(boxOf(kit, "brick")?.min.y).toBe(0);
    }));
  });

  it("puts a canted bay in front of the wall it belongs to", () => {
    const outline = cantedOutline(eastWall, { x: 5, width: 4, depth: 1, cant: 0.8 });
    expect(Math.max(...outline.map(({ x }) => x))).toBeCloseTo(1);
    expect(outline.map(({ z }) => Number(z.toFixed(2)))).toEqual([3, 3.8, 6.2, 7]);
  });

  it("grows a corbel out to the full bay", () => {
    const kit = kitOf();
    addSteppedCorbel(kit, eastWall, { bay: { x: 5, width: 4, depth: 1, cant: 0.8 }, bottom: 2, top: 3, steps: 4, material: "buffTrim" });
    const box = boxOf(kit, "buffTrim");
    expect([box?.min.y, box?.max.y, box?.max.x]).toEqual([2, 3, 1]);
  });

  it("spreads scrolls beside a shield only when asked", () => {
    const widthOf = (hasScrolls: boolean): number => {
      const kit = kitOf();
      addShield(kit, eastWall, { x: 5, y: 3, height: 1, stone: "buffTrim", hasScrolls });
      const box = boxOf(kit, "buffTrim");
      return (box?.max.z ?? 0) - (box?.min.z ?? 0);
    };
    expect(widthOf(true)).toBeGreaterThan(2 * widthOf(false));
  });
});
