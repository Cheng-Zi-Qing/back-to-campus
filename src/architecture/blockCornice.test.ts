import { describe, expect, it } from "vitest";
import { addBlockCornice } from "./blockCornice";
import { frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import type { WallPoint } from "./strut";

const WIDTH = 10;
const frame = frameOf({ x: [0, WIDTH], z: [-4, 0] }, "south");

function built(path: readonly WallPoint[], spacing: number) {
  const kit = createMeshKit<FacadeMaterial>();
  addBlockCornice(kit, frame, { path, out: 0.6, high: 0.35, spacing, material: "paleMetal" });
  const geometry = kit.build().get("paleMetal");
  geometry?.computeBoundingBox();
  return { box: geometry?.boundingBox, corners: geometry?.getAttribute("position").count ?? 0 };
}

describe("cornice with a row of blocks", () => {
  it("hangs under its line and stands out from the wall as far as asked", () => {
    const { box } = built([[0, 5], [WIDTH, 5]], 1);
    expect(box?.max.y).toBeCloseTo(5);
    expect(box?.min.y).toBeCloseTo(4.65);
    expect(box?.max.z).toBeCloseTo(0.6);
  });

  it("follows a gable up and down", () => {
    const { box } = built([[0, 5], [WIDTH / 2, 8], [WIDTH, 5]], 1);
    expect(box?.max.y).toBeGreaterThan(7.9);
    expect(box?.min.y).toBeGreaterThan(4.5);
  });

  it("carries more blocks when they stand closer", () => {
    expect(built([[0, 5], [WIDTH, 5]], 0.5).corners).toBeGreaterThan(built([[0, 5], [WIDTH, 5]], 1).corners);
  });
});
