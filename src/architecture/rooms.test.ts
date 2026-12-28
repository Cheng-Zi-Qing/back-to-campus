import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial, Plot } from "./facade";
import { frameOf } from "./facade";
import { createMeshKit } from "./meshKit";
import { addArmchair, addBookcases, addDesks, addTableSet } from "./roomFurniture";
import { addDoorScreen, addWalls, cutOut, DOOR_WIDE, floorDecks, lampSpots, roomRails, wallLines } from "./rooms";

const HALL: Plot = { x: [0, 20], z: [0, 10] };
const areaOf = ({ x, z }: Plot): number => (x[1] - x[0]) * (z[1] - z[0]);
const boundsOf = (draw: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void) => {
  const kit = createMeshKit<FacadeMaterial>();
  draw(kit);
  return [...kit.build()].map(([name, geometry]) => { geometry.computeBoundingBox(); return { name, box: geometry.boundingBox }; });
};

describe("rooms", () => {
  it("cuts a stair hole out of a floor and keeps all of the rest", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 9 }), fc.integer({ min: 11, max: 19 }), fc.integer({ min: 1, max: 4 }), fc.integer({ min: 5, max: 9 }), (west, east, north, south) => {
      const hole: Plot = { x: [west, east], z: [north, south] };
      const rest = cutOut([HALL], hole);
      expect(rest.reduce((sum, plot) => sum + areaOf(plot), 0)).toBeCloseTo(areaOf(HALL) - areaOf(hole));
      expect(rest.every(({ x, z }) => x[1] <= west || x[0] >= east || z[1] <= north || z[0] >= south)).toBe(true);
    }));
  });

  it("leaves a floor alone that the hole does not touch", () => {
    expect(cutOut([HALL], { x: [30, 40], z: [0, 10] })).toEqual([HALL]);
  });

  it("lays a deck over the whole of each floor, without railings", () => {
    const [deck] = floorDecks([HALL], -3);
    expect(deck).toMatchObject({ width: 10, edges: { left: "none", right: "none" }, points: [{ x: 0, y: -3, z: 5 }, { x: 20, y: -3, z: 5 }] });
  });

  it("walks along the walls of several joined halls without a wall between them", () => {
    const lines = wallLines([HALL, { x: [8, 12], z: [10, 30] }]);
    expect(lines.reduce((sum, { from, to }) => sum + to - from, 0)).toBeCloseTo(2 * 20 + 2 * 30);
    expect(lines).toContainEqual({ face: { side: "east", at: 8 }, from: 10, to: 30 });
    expect(lines).toContainEqual({ face: { side: "north", at: 10 }, from: 12, to: 20 });
    expect(lines).toContainEqual({ face: { side: "south", at: 0 }, from: 0, to: 20 });
  });

  it("turns every wall towards the hall it bounds", () => {
    fc.assert(fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 9 }), fc.integer({ min: 0, max: 9 }), fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 6 })), { minLength: 1, maxLength: 5 }), (spots) => {
      const halls = spots.map(([west, north, wide, deep]): Plot => ({ x: [west, west + wide], z: [north, north + deep] }));
      const isInside = (x: number, z: number): boolean => halls.some((hall) => x > hall.x[0] && x < hall.x[1] && z > hall.z[0] && z < hall.z[1]);
      const out = { north: [0, -0.1], south: [0, 0.1], east: [0.1, 0], west: [-0.1, 0] } as const;
      for (const { face: { side, at }, from, to } of wallLines(halls)) {
        const isAlongX = side === "north" || side === "south";
        const [x, z] = isAlongX ? [from + 0.5, at] : [at, from + 0.5];
        expect(to).toBeGreaterThan(from);
        expect([isInside(x + out[side][0], z + out[side][1]), isInside(x - out[side][0], z - out[side][1])]).toEqual([true, false]);
      }
    }));
  });

  it("stops a walker at exactly the walls that are drawn", () => {
    const wall: Plot = { x: [4, 4.2], z: [0, 10] };
    const [drawn] = boundsOf((kit) => addWalls(kit, [wall], { floor: 0, ceiling: 3, material: "panel" }));
    const [rail] = roomRails([wall], 0);
    expect(drawn?.box?.min.x).toBeCloseTo(Math.min(...(rail?.ring ?? []).map(([x]) => x)));
    expect(drawn?.box?.max.z).toBeCloseTo(Math.max(...(rail?.ring ?? []).map(([, z]) => z)));
  });

  it("spreads lamps evenly about the middle of a room", () => {
    const spots = lampSpots(HALL, { pitch: [4, 4], margin: 1 });
    expect(spots).toHaveLength(15);
    expect(spots.reduce((sum, [x]) => sum + x, 0) / spots.length).toBeCloseTo(10);
  });

  it("leaves the doorway between two open leaves free", () => {
    const frame = frameOf({ x: [0, 10], z: [0, 1] }, "south");
    const glass = createMeshKit<FacadeMaterial>();
    addDoorScreen(glass, frame, { left: 0, right: 10, floor: 0, top: 3, doors: [5], glass: "clearGlass", bar: "bronze" });
    const position = glass.build().get("clearGlass")?.getAttribute("position");
    const inTheWay = Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0] as const).filter(([x, y]) => Math.abs(x - 5) < DOOR_WIDE / 2 - 0.1 && y < 2.1);
    expect(inTheWay).toEqual([]);
  });

  it("keeps furniture on the floor and inside its plot", () => {
    const parts = boundsOf((kit) => {
      addBookcases(kit, { plot: { x: [2, 8], z: [2, 2.6] }, floor: 1, along: "x", frame: "greyMetal", books: ["wood", "door"], seed: 3 });
      addDesks(kit, { plot: { x: [2, 8], z: [5, 6.4] }, floor: 1, along: "x", top: "panel", screen: "bronze", chair: "door" });
      addTableSet(kit, { x: 14, z: 5, floor: 1, top: "panel", chair: "door" });
      addArmchair(kit, { x: 17, z: 5, floor: 1, material: "copper", faces: "west" });
    });
    expect(Math.min(...parts.map(({ box }) => box?.min.y ?? 0))).toBeGreaterThanOrEqual(1 - 1e-6);
    expect(parts.every(({ box }) => (box?.min.x ?? 0) > 1.9 && (box?.max.x ?? 0) < 20)).toBe(true);
  });
});
