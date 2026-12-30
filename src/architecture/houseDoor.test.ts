import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addHouseDoor } from "./houseDoor";
import type { HouseDoor } from "./houseDoor";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const wall = facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 });
const opening = { x: 5, bottom: 1, width: 1.8, height: 2.4 };
const boxOf = (door: Omit<HouseDoor, "opening" | "leaf" | "frame">, material: FacadeMaterial) => {
  const kit = createMeshKit<FacadeMaterial>();
  addHouseDoor(kit, wall, { opening, leaf: "door", frame: "panel", ...door });
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("a house door", () => {
  it("fills its opening and stays behind the face of the wall", () => {
    const frame = boxOf({}, "panel");
    expect((frame?.max.x ?? 0) - (frame?.min.x ?? 0)).toBeCloseTo(1.8);
    expect([frame?.min.y, frame?.max.y]).toEqual([expect.closeTo(1), expect.closeTo(3.4)]);
    expect(boxOf({}, "door")?.min.z).toBeGreaterThan(0);
  });

  it("leaves room beside and above the leaf for glass", () => {
    const leaf = boxOf({ sidelight: 0.35, transom: 0.3 }, "door");
    expect((leaf?.max.x ?? 0) - (leaf?.min.x ?? 0)).toBeLessThan(1.8 - 0.7);
    expect(leaf?.max.y).toBeLessThan(3.1);
    const glass = boxOf({ sidelight: 0.35, transom: 0.3 }, "glass");
    expect(glass?.max.y).toBeGreaterThan(3.1);
  });

  it("has glass in the leaf only when asked", () => {
    expect(boxOf({}, "glass")).toBeUndefined();
    expect(boxOf({ glazing: { from: 0.5, to: 0.95, lights: [3, 3] } }, "glass")?.min.y).toBeGreaterThan(2);
  });
});
