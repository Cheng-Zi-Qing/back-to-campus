import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { frameOf } from "./facade";
import { createMeshKit } from "./meshKit";
import { addArchedPortal, addGablePeak, addRidgeRoof, addRoundTower } from "./romanesque";

type TestKit = ReturnType<typeof createMeshKit<FacadeMaterial>>;
const pointsOf = (kit: TestKit, material: FacadeMaterial) => {
  const position = requirePresent(kit.build().get(material), material).getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
};

describe("addRidgeRoof", () => {
  it("rises from the eaves to the ridge and nowhere above", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addRidgeRoof(kit, { corners: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 30 }, { x: 0, z: 30 }], ridge: [{ x: 5, z: 6 }, { x: 5, z: 24 }], eaves: 12, peak: 19 });
    const roof = pointsOf(kit, "darkRoof");
    expect(Math.min(...roof.map(({ y }) => y))).toBe(12);
    for (const { x, z } of roof.filter(({ y }) => y === 19)) expect([x === 5, z >= 6 && z <= 24]).toEqual([true, true]);
  });
});

describe("addRoundTower", () => {
  it("keeps its walls on the circle, its windows where asked and its cone on top", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addRoundTower(kit, { center: { x: 20, z: 40 }, radius: 3.3, foot: 0, eaves: 14, peak: 18, windowTurns: [0], rows: [{ sill: 4, height: 2.5 }], hasArches: false, finial: 1 });
    for (const { x, z } of pointsOf(kit, "buffStone")) expect(Math.hypot(x - 20, z - 40)).toBeLessThan(3.35);
    const glass = pointsOf(kit, "glass");
    expect(Math.min(...glass.map(({ x }) => x))).toBeGreaterThan(22.5);
    expect(Math.max(...pointsOf(kit, "darkRoof").map(({ y }) => y))).toBeCloseTo(18);
  });
});

describe("addArchedPortal", () => {
  it("leaves the opening free under the arch", () => {
    const kit = createMeshKit<FacadeMaterial>();
    const frame = frameOf({ x: [0, 6], z: [-5, 0] }, "south");
    addArchedPortal(kit, frame, { bottom: 0, top: 8, floor: 1, springing: 3.4, radius: 2, ringWidth: 1, depth: 0.8 });
    const inside = pointsOf(kit, "buffStone").filter(({ x, y }) => y > 1.01 && Math.abs(x - 3) < 1.9 && y < 3.4);
    expect(inside).toEqual([]);
    expect(Math.max(...pointsOf(kit, "buffTrim").map(({ y }) => y))).toBeCloseTo(6.4, 1);
  });
});

describe("addGablePeak", () => {
  it("is a triangle over the whole front", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGablePeak(kit, frameOf({ x: [0, 12], z: [-5, 0] }, "south"), { base: 12, peak: 18 });
    const stone = pointsOf(kit, "buffStone");
    for (const { x, y } of stone) expect(y).toBeLessThanOrEqual(12 + 6 * (1 - Math.abs(x - 6) / 6) + 1e-6);
    expect(Math.max(...stone.map(({ y }) => y))).toBeCloseTo(18);
  });
});
