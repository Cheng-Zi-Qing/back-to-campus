import { describe, expect, it } from "vitest";
import type { FacadeMaterial, Kit } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addLouveredSteeple, addOpenShutters } from "./steeple";

const boxOf = (kit: Kit, material: FacadeMaterial) => {
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox ?? undefined;
};

describe("a louvered steeple", () => {
  const kit = createMeshKit<FacadeMaterial>();
  addLouveredSteeple(kit, { center: { x: 4, z: -6 }, width: 2, foot: 5, shoulder: 6, cornice: 9, tip: 12, finial: 13, body: "paleMetal", roof: "slateRoof", dark: "interior" });

  it("stands centred with its spire under the finial", () => {
    const [body, roof] = [boxOf(kit, "paleMetal"), boxOf(kit, "slateRoof")];
    expect([body?.min.y, body?.max.y, roof?.max.y]).toEqual([5, 13, 12]);
    expect(((roof?.min.x ?? 0) + (roof?.max.x ?? 0)) / 2).toBeCloseTo(4);
    expect(((roof?.min.z ?? 0) + (roof?.max.z ?? 0)) / 2).toBeCloseTo(-6);
  });

  it("keeps the dark louver openings between shoulder and cornice", () => {
    const dark = boxOf(kit, "interior");
    expect(dark?.min.y).toBeGreaterThan(6);
    expect(dark?.max.y).toBeLessThan(9);
  });
});

describe("open shutters", () => {
  it("never cover the window between them", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addOpenShutters(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { x: 5, sill: 1, springing: 3, rise: 0.5, halfOpening: 0.7, width: 0.45, material: "paleMetal" });
    const position = kit.build().get("paleMetal")?.getAttribute("position");
    const asides = Array.from({ length: position?.count ?? 0 }, (_, index) => Math.abs((position?.getX(index) ?? 0) - 5));
    expect(Math.min(...asides)).toBeGreaterThanOrEqual(0.7 - 1e-6);
    expect(Math.max(...asides)).toBeCloseTo(1.15);
  });
});
