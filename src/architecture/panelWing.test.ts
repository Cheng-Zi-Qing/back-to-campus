import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPanelWing, PANEL_DEEP } from "./panelWing";
import type { PanelWing } from "./panelWing";

const WING: PanelWing = {
  plot: { x: [0, 20], z: [0, 14] }, foot: 0, top: 12.45, heads: [12, 9.45], brick: "redBrick",
  north: { windows: [{ x: 4 }, { x: 8 }, { x: 12, width: 1 }], coolers: true, brickWindows: [{ x: 4, bottom: 2, width: 1.7, height: 1.5 }] },
};
const boxOf = (geometry: BufferGeometry | undefined): Box3 => new Box3().setFromBufferAttribute(geometry?.getAttribute("position") as never);
const partsOf = (wing: PanelWing): ReadonlyMap<FacadeMaterial, BufferGeometry> => {
  const kit = createMeshKit<FacadeMaterial>();
  addPanelWing(kit, wing);
  return kit.build();
};

describe("a dormitory wing with metal panel walls between brick ends", () => {
  it("sets the panels back behind the brick ends and keeps the brick inside the plot", () => {
    const parts = partsOf(WING);
    expect(boxOf(parts.get("greyMetal")).min.z).toBeGreaterThan(PANEL_DEEP - 0.35);
    expect(boxOf(parts.get("redBrick")).min.z).toBeGreaterThanOrEqual(0);
    expect(boxOf(parts.get("redBrick")).max.x).toBeLessThanOrEqual(20);
  });

  it("puts a cooler in every window but the narrow ones, one for each storey", () => {
    const withCoolers = partsOf(WING).get("lightMetal")?.getAttribute("position").count ?? 0;
    const without = partsOf({ ...WING, north: { ...WING.north, windows: WING.north?.windows ?? [], coolers: false } }).get("lightMetal")?.getAttribute("position").count ?? 0;
    expect(withCoolers - without).toBe(2 * 2 * 36);
  });

  it("leaves glass, not wall, in the middle of every window", () => {
    const glass = partsOf(WING).get("glass")?.getAttribute("position");
    const isGlazed = (x: number, y: number): boolean => Array.from({ length: (glass?.count ?? 0) / 36 }, (_, box) => {
      const spots = Array.from({ length: 36 }, (_, corner) => [glass?.getX(box * 36 + corner) ?? 0, glass?.getY(box * 36 + corner) ?? 0] as const);
      const [xs, ys] = [spots.map(([a]) => a), spots.map(([, b]) => b)];
      return x > Math.min(...xs) && x < Math.max(...xs) && y > Math.min(...ys) && y < Math.max(...ys);
    }).some(Boolean);
    for (const x of [4, 8, 12]) for (const y of [11.2, 8.7]) expect(isGlazed(x, y)).toBe(true);
    expect(isGlazed(4, 2.7)).toBe(true);
    expect(isGlazed(8, 2.7)).toBe(false);
  });

  it("closes the roof at the height given", () => {
    expect(boxOf(partsOf(WING).get("roof")).max.y).toBeCloseTo(12.45, 5);
  });
});
