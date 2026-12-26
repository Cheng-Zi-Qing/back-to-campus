import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { paperEdges } from "../inspect/paperEdges";
import { addPlane } from "./curvedBands";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addHippedRoof, addPitchedRoof, addPointedRoof } from "./pitchedRoof";

const rectangle = (half: number) => [{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }];
const EAVE = { high: 0.25, deep: 0.5, material: "buffTrim" } as const;
const boxOf = (geometry: BufferGeometry | undefined): Box3 => new Box3().setFromBufferAttribute(geometry?.getAttribute("position") as never);
const openEdges = (add: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void): number => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  return paperEdges([...kit.build()].map(([material, geometry]) => ({ material, geometry })), () => 0, { nextDoor: [] }).length;
};

describe("a board along the eaves", () => {
  it.each([["clockwise", rectangle(6)], ["the other way round", rectangle(6).toReversed()]] as const)("gives a hipped roof drawn %s an edge", (_, base) => {
    const crown = base.map(({ x, z }) => ({ x: x / 3, z: z / 3 }));
    const roof = { base, crown, eaves: 8, top: 11, material: "slateRoof" } as const;
    const lid = { outline: crown, height: 11, material: "slateRoof", facing: "up" } as const;
    expect(openEdges((kit) => { addPlane(kit, lid); addHippedRoof(kit, { ...roof, eave: EAVE }); })).toBe(0);
    expect(openEdges((kit) => { addPlane(kit, lid); addHippedRoof(kit, roof); })).toBeGreaterThan(0);
    const kit = createMeshKit<FacadeMaterial>();
    addHippedRoof(kit, { ...roof, eave: EAVE });
    const board = boxOf(kit.build().get("buffTrim"));
    expect([board.min.x, board.max.x, board.min.y, board.max.y].map((value) => Number(value.toFixed(2)))).toEqual([-6, 6, 7.75, 8]);
  });

  it("closes a pointed roof all around", () => {
    expect(openEdges((kit) => addPointedRoof(kit, { corners: rectangle(4), eaves: 8, peak: 10, material: "slateRoof", eave: EAVE }))).toBe(0);
  });

  it("lies under both eaves of a pitched roof and leaves the gables alone", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addPitchedRoof(kit, { plot: { x: [-5, 5], z: [-9, 9] }, ridge: "z", eaves: 8, peak: 11, overhang: 0.5, material: "slateRoof", eave: EAVE });
    const boards = kit.build().get("buffTrim")?.getAttribute("position");
    const reaches = Array.from({ length: boards?.count ?? 0 }, (_, index) => Math.abs(boards?.getX(index) ?? 0));
    expect(Math.min(...reaches)).toBeCloseTo(5, 5);
    expect(Math.max(...reaches)).toBeCloseTo(5.5, 5);
  });
});
