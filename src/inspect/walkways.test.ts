import { BoxGeometry, Group, LOD, Mesh, MeshBasicMaterial } from "three";
import { describe, expect, it } from "vitest";
import type { Deck } from "../world/bridges";
import { piercedDecks, walkFaults } from "./walkways";

const flat = { surfaceAt: () => 0, isBlocked: () => false };
const walk = { kind: "footway", points: [[0, 0], [20, 0]] } as const;
const floor = { kind: "path", width: 3, points: [{ x: 0, y: 4, z: 0 }, { x: 30, y: 4, z: 0 }] } as const;
const street = { kind: "footway", name: null, width: 3, points: [[0, 0], [30, 0]], bridge: true, tunnel: false } as unknown as NonNullable<Deck["street"]>;
const deck = { ...floor, street };
const columnAt = (x: number, z: number): Group => {
  const column = new Mesh(new BoxGeometry(0.4, 3, 0.4), new MeshBasicMaterial({ name: "stone" }));
  column.position.set(x, 5, z);
  const group = new Group().add(column);
  group.updateMatrixWorld();
  return group;
};
const wallAt = (x: number, y: number): Group => {
  const wall = new Mesh(new BoxGeometry(0.3, 3, 6), new MeshBasicMaterial({ name: "brick" }));
  wall.position.set(x, y, 0);
  const group = new Group().add(wall);
  group.updateMatrixWorld();
  return group;
};

describe("walking every mapped walk", () => {
  it("is quiet on open ground", () => {
    expect(walkFaults([walk], flat)).toEqual([]);
  });

  it("reports a wall across the middle once", () => {
    const faults = walkFaults([walk], { ...flat, isBlocked: (x) => x > 9 && x < 11 });
    expect(faults).toHaveLength(1);
    expect(faults[0]?.x).toBeCloseTo(9.5, 0);
  });

  it("steps aside for a wall that the mapped line only brushes", () => {
    expect(walkFaults([walk], { ...flat, isBlocked: (x, z) => x > 5 && x < 15 && z > -0.4 && z < 3 })).toEqual([]);
  });

  it("does not slip through a slanting wall", () => {
    expect(walkFaults([walk], { ...flat, isBlocked: (x, z) => Math.abs(x - 10 - z * 2) < 1.4 })).toHaveLength(1);
  });

  it("reports where a drive that begins inside a garage comes out, not where it begins", () => {
    const faults = walkFaults([walk], { ...flat, isBlocked: (x) => x < 12 });
    expect(faults).toHaveLength(1);
    expect(Math.abs((faults[0]?.x ?? 0) - 12)).toBeLessThan(1);
  });

  it("steps out of a door onto its bridge, not onto the ground below it", () => {
    const bridgeAt = (x: number): number => (x < 12 ? 4 - x / 3 : 0);
    const surfaceAt = (x: number, _: number, fromY: number): number => (bridgeAt(x) <= fromY + 1.5 ? bridgeAt(x) : 0);
    expect(walkFaults([walk], { ...flat, surfaceAt })).toEqual([]);
    expect(walkFaults([walk], { ...flat, surfaceAt: (x) => (x < 12 ? 4 : 0) })).toHaveLength(1);
  });

  it("may begin below a bridge as well as on it", () => {
    const surfaceAt = (x: number, _: number, fromY: number): number => (x < 6 && fromY >= 4 ? 4 : 0);
    expect(walkFaults([walk], { ...flat, surfaceAt })).toEqual([]);
  });

  it("reports both walls of a building that a walk runs through", () => {
    expect(walkFaults([walk], { ...flat, isBlocked: (x) => x > 5 && x < 15 })).toHaveLength(2);
  });

  it("does not walk around the edge of a square, but does walk a path that comes back to its start", () => {
    const ring = [[0, 0], [20, 0], [20, 20], [0, 0]] as const;
    const walled = { ...flat, isBlocked: (x: number) => x > 9 && x < 11 };
    expect(walkFaults([{ kind: "pedestrian", points: ring }], walled)).toEqual([]);
    expect(walkFaults([{ kind: "footway", points: ring }], walled)).not.toEqual([]);
  });

  it("tells a flooded walk from a walled one", () => {
    const flooded = { surfaceAt: () => -3, isBlocked: () => true };
    expect(walkFaults([walk], flooded, -3)).toMatchObject([{ kind: "a walk under water" }]);
  });

  it("lets a walk end at a door", () => {
    expect(walkFaults([walk], { ...flat, isBlocked: (x) => x > 19 })).toEqual([]);
  });

  it("reports a sudden drop, and no stairs", () => {
    expect(walkFaults([walk], { ...flat, surfaceAt: (x) => (x > 10 ? -2 : 0) })).toHaveLength(1);
    expect(walkFaults([{ ...walk, kind: "steps" }], { ...flat, surfaceAt: (x) => x * 0.6 })).toEqual([]);
  });
});

describe("looking along a bridge", () => {
  it("reports a wall that stands through it", () => {
    expect(piercedDecks([deck], [wallAt(12, 5)])).toMatchObject([{ detail: expect.stringContaining("brick") as string }]);
  });

  it("reports a column on a bridge, but lets a porch have columns and a rail as long as one can pass", () => {
    expect(piercedDecks([deck], [columnAt(12, 0.9)])).toHaveLength(1);
    expect(piercedDecks([floor], [columnAt(12, 0.9), columnAt(20, 0), columnAt(26, -0.9)])).toEqual([]);
    expect(piercedDecks([floor], [columnAt(8, 0), wallAt(20, 5)])).toMatchObject([{ detail: expect.stringContaining("brick") as string }]);
  });

  it("looks at things as they are seen from near, not at their rough shape for far away", () => {
    const ground = new LOD();
    ground.addLevel(wallAt(12, 1), 0);
    ground.addLevel(wallAt(12, 5), 100);
    expect(piercedDecks([deck], [ground])).toEqual([]);
    const built = new LOD();
    built.addLevel(wallAt(12, 5), 0);
    expect(piercedDecks([deck], [built])).toHaveLength(1);
  });

  it("does not mind what is under it or where it ends", () => {
    expect(piercedDecks([deck], [wallAt(12, 1), wallAt(29.8, 5)])).toEqual([]);
  });
});
