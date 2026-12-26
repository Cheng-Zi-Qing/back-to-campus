import { describe, expect, it } from "vitest";
import type { MapSummary } from "../world/mapPackage";
import { railBlocks } from "../world/railBlocks";
import { campusSolids, FENCE_HEIGHT } from "./solids";

const FLOOR = 4;
const nothing = { lines: [], buildings: [], quays: [], retainingWalls: [], rails: [], terrainCuts: [], kerbs: [], ramps: [], waterLevel: -9 };
const tree = (z: number): MapSummary["trees"][number] => ({ x: 10, z, height: 9, crownRadius: 3, species: "oak" as MapSummary["trees"][number]["species"] });
const summary = { ...nothing, trees: [tree(0), tree(30)], areaMeters: { west: -50, east: 50, north: -50, south: 50 } } as unknown as MapSummary;
const terrain = { area: summary.areaMeters, heightAt: () => 0 };
const bridge = { kind: "path", width: 4, points: [{ x: 0, y: FLOOR, z: 0 }, { x: 20, y: FLOOR, z: 0 }] } as const;
const solids = campusSolids(summary, { terrain, decks: [bridge], signs: [], plants: [], lamps: [], crafted: { decks: [], walls: [], withOwnWalls: new Set<number>(), rails: railBlocks([[[0, FLOOR, 20], [0.7, FLOOR, 20]]]) } });

describe("the solids of the campus", () => {
  it("hold a railing at its own height, so that one can still walk under it", () => {
    const rail = solids.find((solid) => solid.kind === "wall");
    expect(rail).toMatchObject({ top: FLOOR + FENCE_HEIGHT });
    expect(rail?.kind === "wall" ? rail.foot : 0).toBeGreaterThan(FLOOR - 0.5);
  });

  it("leave out the trees that are not drawn because a bridge runs through them", () => {
    expect(solids.flatMap((solid) => (solid.kind === "post" ? [solid.z] : []))).toEqual([30]);
  });

  it("stand a lamp on the terrace it is drawn on, not on the earth below", () => {
    const terrace = { kind: "path", width: 4, points: [{ x: -20, y: 2.9, z: 0 }, { x: -10, y: 2.9, z: 0 }] } as const;
    const crafted = { decks: [terrace], walls: [], withOwnWalls: new Set<number>() };
    const lamps = campusSolids({ ...summary, trees: [] }, { terrain, decks: [], signs: [], plants: [], lamps: [{ x: -15, z: 0 }, { x: -15, z: 20 }], crafted }).flatMap((solid) => (solid.kind === "post" ? [solid.top] : []));
    expect(lamps).toEqual([expect.closeTo(5.9), expect.closeTo(3)]);
  });
});
