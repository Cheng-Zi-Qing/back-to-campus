import { describe, expect, it } from "vitest";
import { paperEdges } from "../inspect/paperEdges";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { frameOf } from "./facade";
import { addGabledShed, shedCorners } from "./gabledShed";
import type { GabledShed } from "./gabledShed";
import { createMeshKit } from "./meshKit";
import { addFramedWindow } from "./framedWindow";

const SHED: GabledShed = { corner: { x: 10, z: 20 }, along: { x: 1, z: 0 }, length: 60, width: 30, heights: { foot: 0, base: 3, band: 9, eaves: 12, ridge: 20 }, vents: 2 };
const pointsOf = (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>, material: FacadeMaterial) => {
  const position = requirePresent(kit.build().get(material), material).getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
};

describe("addGabledShed", () => {
  it("runs the ridge down the middle of the length", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGabledShed(kit, { ...SHED, vents: 0 });
    const roof = pointsOf(kit, "paleMetal").filter(({ y }) => y > 19.99);
    expect(new Set(roof.map(({ z }) => Math.round(z)))).toEqual(new Set([35]));
    expect(Math.max(...roof.map(({ x }) => x)) - Math.min(...roof.map(({ x }) => x))).toBeGreaterThanOrEqual(60);
  });

  it("closes the gable ends up to the ridge", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGabledShed(kit, SHED);
    const ends = pointsOf(kit, "lightMetal").filter(({ x, y }) => Math.abs(x - 10) < 0.3 && y > 19);
    expect(ends.length).toBeGreaterThan(0);
  });

  it("wears the skin it is given and marks the joints between its panels", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGabledShed(kit, { ...SHED, skin: { base: "precast", middle: "concrete", band: "paleChannelGlass" }, seamSpacing: 2, vents: 0 });
    const heightsOf = (material: FacadeMaterial) => pointsOf(kit, material).map(({ y }) => y);
    expect([Math.min(...heightsOf("concrete")), Math.max(...heightsOf("concrete"))]).toEqual([3, 9]);
    expect([Math.min(...heightsOf("fin")), Math.max(...heightsOf("fin"))]).toEqual([3, 9]);
    expect(kit.build().has("brownBrick")).toBe(false);
  });

  it("gives the corners in map coordinates", () => {
    expect(shedCorners(SHED)).toEqual([{ x: 10, z: 20 }, { x: 70, z: 20 }, { x: 70, z: 50 }, { x: 10, z: 50 }]);
  });

  it("has a roof with a thickness, so that no edge looks like paper", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGabledShed(kit, SHED);
    const painted = [...kit.build()].map(([material, geometry]) => ({ material, geometry }));
    expect(paperEdges(painted, () => SHED.heights.foot)).toEqual([]);
  });
});

describe("addFramedWindow", () => {
  it("puts a pale frame around the glass and splits it into panes", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addFramedWindow(kit, frameOf({ x: [0, 20], z: [-5, 0] }, "south"), { left: 4, right: 10, bottom: 5, top: 8, panes: 4 });
    const [glass, stone] = [pointsOf(kit, "curtainGlass"), pointsOf(kit, "precast")];
    expect([Math.min(...glass.map(({ x }) => x)), Math.max(...glass.map(({ x }) => x))]).toEqual([4, 10]);
    expect(Math.min(...stone.map(({ y }) => y))).toBeLessThan(5);
    expect(Math.max(...stone.map(({ z }) => z))).toBeGreaterThan(Math.max(...glass.map(({ z }) => z)));
    expect(new Set(pointsOf(kit, "bronze").map(({ x }) => Math.round(x * 2) / 2)).size).toBeGreaterThanOrEqual(3);
  });
});
