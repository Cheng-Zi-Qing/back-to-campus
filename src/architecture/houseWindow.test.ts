import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addHouseWindow, addWindowTrim } from "./houseWindow";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const wall = facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 });
const opening = { x: 5, bottom: 2, width: 2, height: 1.6 };
const built = (add: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void) => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  return kit.build();
};
const boundsOf = (parts: ReturnType<typeof built>, material: FacadeMaterial) => {
  const geometry = parts.get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("a house window", () => {
  it("stays inside its opening and behind the face of the wall", () => {
    const parts = built((kit) => addHouseWindow(kit, wall, { opening, units: [1, 2, 1], post: 0.1, kind: "hung", lights: [2, 2], frame: "panel" }));
    for (const material of ["panel", "glass"] as const) {
      const box = boundsOf(parts, material);
      expect(box?.min.y).toBeGreaterThanOrEqual(2 - 1e-6);
      expect(box?.max.y).toBeLessThanOrEqual(3.6 + 1e-6);
      expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeLessThanOrEqual(2 + 1e-6);
      expect(box?.min.z).toBeGreaterThan(0);
    }
  });

  it("has more bars the more lights it has", () => {
    const corners = (lights: readonly [number, number]) => built((kit) => addHouseWindow(kit, wall, { opening, kind: "hung", lights, frame: "panel" })).get("panel")?.getAttribute("position").count ?? 0;
    expect(corners([3, 2])).toBeGreaterThan(corners([1, 1]));
  });
});

describe("the trim of a house window", () => {
  it("has a head wider than the opening and a sill below it", () => {
    const box = boundsOf(built((kit) => addWindowTrim(kit, wall, { opening, head: { high: 0.3, past: 0.1, splay: 0.05 }, sill: { high: 0.12, past: 0.1 }, material: "castStone" })), "castStone");
    expect(box?.min.y).toBeCloseTo(1.88);
    expect(box?.max.y).toBeCloseTo(3.9);
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(2.3);
  });

  it("has casings beside the opening when asked", () => {
    const box = boundsOf(built((kit) => addWindowTrim(kit, wall, { opening, casing: 0.15, material: "castStone" })), "castStone");
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(2.3);
    expect(box?.min.y).toBeCloseTo(2);
  });
});
