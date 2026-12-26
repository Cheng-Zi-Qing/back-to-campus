import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSlantPanel, addSlantWall, slantPanelRing } from "./slantPanel";

const boxOf = (geometry: BufferGeometry | undefined): Box3 => new Box3().setFromBufferAttribute(geometry?.getAttribute("position") as never);
const FROM = { x: 0, z: 0, bottom: 1, top: 3 } as const;
const TO = { x: 10, z: 0, bottom: 2, top: 7 } as const;

describe("slant panel", () => {
  it("keeps its own bottom and top at each end", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlantPanel(kit, { from: FROM, to: TO, thick: 0.4, material: "rustSteel" });
    const position = kit.build().get("rustSteel")?.getAttribute("position");
    const heightsAt = (x: number): number[] => Array.from({ length: position?.count ?? 0 }, (_, index) => index).filter((index) => Math.abs((position?.getX(index) ?? NaN) - x) < 1e-6).map((index) => position?.getY(index) ?? NaN);
    expect([Math.min(...heightsAt(0)), Math.max(...heightsAt(0))]).toEqual([1, 3]);
    expect([Math.min(...heightsAt(10)), Math.max(...heightsAt(10))]).toEqual([2, 7]);
  });

  it("is as thick as asked and stands on the ring it gives to walkers", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlantPanel(kit, { from: FROM, to: TO, thick: 0.4, material: "rustSteel" });
    const box = boxOf(kit.build().get("rustSteel"));
    expect([box.min.z, box.max.z]).toEqual([expect.closeTo(-0.2, 6), expect.closeTo(0.2, 6)]);
    expect(slantPanelRing({ from: FROM, to: TO, thick: 0.4 }).map(([x, z]) => [x, Math.abs(z)])).toEqual([[0, 0.2], [10, 0.2], [10, 0.2], [0, 0.2]]);
  });

  it("faces outward on every side", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlantPanel(kit, { from: FROM, to: TO, thick: 0.4, material: "rustSteel" });
    const geometry = kit.build().get("rustSteel");
    const [position, normal] = [geometry?.getAttribute("position"), geometry?.getAttribute("normal")];
    for (let index = 0; index < (position?.count ?? 0); index++) expect((position?.getZ(index) ?? 0) * (normal?.getZ(index) ?? 0)).toBeGreaterThanOrEqual(-1e-9);
  });
});

describe("slant wall", () => {
  it("follows a bottom and a top that change along a curved path", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlantWall(kit, { path: [{ x: 0, z: 0 }, { x: 5, z: 0.5 }, { x: 10, z: 2 }], bottom: ({ x }) => -x / 10, top: ({ x }) => 4 + x / 10, material: "rustSteel" });
    const box = boxOf(kit.build().get("rustSteel"));
    expect([box.min.y, box.max.y]).toEqual([expect.closeTo(-1, 6), expect.closeTo(5, 6)]);
  });
});
