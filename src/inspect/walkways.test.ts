import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from "three";
import { describe, expect, it } from "vitest";
import { piercedDecks, walkFaults } from "./walkways";

const flat = { surfaceAt: () => 0, isBlocked: () => false };
const walk = { kind: "footway", points: [[0, 0], [20, 0]] } as const;
const deck = { kind: "path", width: 3, points: [{ x: 0, y: 4, z: 0 }, { x: 30, y: 4, z: 0 }] } as const;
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

  it("lets a walk end at a door", () => {
    expect(walkFaults([walk], { ...flat, isBlocked: (x) => x > 19 })).toEqual([]);
  });

  it("does not take the edge of a plaza for a walk, and does walk a footway that goes around", () => {
    const around = [[0, 0], [20, 0], [20, 20], [0, 0]] as const;
    const walled = { ...flat, isBlocked: (x: number, z: number) => x > 9 && x < 11 && z === 0 };
    expect(walkFaults([{ kind: "pedestrian", points: around }], walled)).toEqual([]);
    expect(walkFaults([{ kind: "footway", points: around }], walled)).toHaveLength(1);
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

  it("does not mind what is under it or where it ends", () => {
    expect(piercedDecks([deck], [wallAt(12, 1), wallAt(29.8, 5)])).toEqual([]);
  });
});
