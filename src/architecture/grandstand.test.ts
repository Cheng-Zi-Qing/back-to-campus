import { Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { addSeating, clippedSouthOf, decksAlong } from "./grandstand";
import type { SeatingBlock } from "./grandstand";
import { createMeshKit } from "./meshKit";

const BLOCK: SeatingBlock = {
  front: [{ x: 0, z: 0 }, { x: 0, z: 40 }], back: [{ x: 16, z: 0 }, { x: 16, z: 40 }],
  profile: [{ share: 0, y: 1 }, { share: 0.5, y: 4 }, { share: 1, y: 9 }], foot: { front: -1, sides: -1 }, walls: [true, true],
};
const partsOf = (block: SeatingBlock) => {
  const kit = createMeshKit<FacadeMaterial>();
  addSeating(kit, block);
  return kit.build();
};
const meshes = new Map([...partsOf(BLOCK)].map(([name, geometry]) => [name, new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))]));
const heightOf = (name: FacadeMaterial, x: number, z: number): number | undefined => {
  const mesh = requirePresent(meshes.get(name), `${name} part of the stand`);
  return new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(mesh)[0]?.point.y;
};

describe("a grandstand", () => {
  it("follows the measured profile within half a step", () => {
    for (const [x, y] of [[0.4, 1.1], [8, 4], [12, 6.5], [15.6, 8.8]] as const) expect(Math.abs((heightOf("concrete", x, 10.3) ?? 99) - y)).toBeLessThan(0.3);
  });

  it("climbs in level steps rather than a slope", () => {
    const heights = Array.from({ length: 150 }, (_, index) => heightOf("concrete", 0.55 + index * 0.1, 10.3) ?? 99);
    const steps = heights.slice(1).map((height, index) => height - (heights[index] ?? 0));
    expect(steps.every((step) => step > -1e-6)).toBe(true);
    expect(steps.filter((step) => step > 0.05).length).toBeLessThan(25);
  });

  it("leaves aisles without benches from front to back", () => {
    const benchShares = Array.from({ length: 200 }, (_, index) => index * 0.2 + 0.1).map((z) => Array.from({ length: 40 }, (_, step) => heightOf("lightMetal", step * 0.4 + 0.1, z)).some((height) => height !== undefined));
    const empty = benchShares.filter((hasBench) => !hasBench).length / benchShares.length;
    expect(empty).toBeGreaterThan(0.05);
    expect(empty).toBeLessThan(0.3);
  });

  it("closes only the ends that are asked for", () => {
    const open = partsOf({ ...BLOCK, walls: [false, false] }).get("redBrick")?.getAttribute("position").count ?? 0;
    expect(partsOf(BLOCK).get("redBrick")?.getAttribute("position").count).toBeGreaterThan(open);
  });
});

describe("an opening in a grandstand", () => {
  const OPEN: SeatingBlock = { ...BLOCK, aisles: () => [0.5], openings: [{ along: 0.5, wide: 4, depth: [0.4, 0.6], floor: 3.2 }] };
  const open = new Map([...partsOf(OPEN)].map(([name, geometry]) => [name, new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))]));
  const openHeight = (name: FacadeMaterial, x: number, z: number): number | undefined => new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(requirePresent(open.get(name), name))[0]?.point.y;

  it("goes down to its own floor where the rows are cut away", () => {
    expect(openHeight("concrete", 8, 20)).toBeCloseTo(3.2);
    expect(openHeight("concrete", 8, 12)).toBeGreaterThan(3.7);
  });
  it("carries no bench over the hole", () => {
    expect(Array.from({ length: 12 }, (_, step) => openHeight("lightMetal", 6.6 + step * 0.2, 19)).every((height) => height === undefined)).toBe(true);
  });
  it("runs no bench and no step through the walls beside the hole, wherever its edges fall between the rows", () => {
    const UNEVEN: SeatingBlock = { ...BLOCK, openings: [{ along: 0.3, wide: 4, depth: [0.43, 0.61], floor: 3.2 }] };
    const uneven = new Map([...partsOf(UNEVEN)].map(([name, geometry]) => [name, new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))]));
    const hit = (name: FacadeMaterial, x: number, z: number): number | undefined => new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(requirePresent(uneven.get(name), name))[0]?.point.y;
    const depths = Array.from({ length: 56 }, (_, step) => 16 * 0.43 + 0.02 + step * 0.05);
    for (const z of [10.12, 12, 13.88]) expect(depths.filter((x) => hit("lightMetal", x, z) !== undefined)).toEqual([]);
    expect(depths.filter((x) => (hit("concrete", x, 12) ?? 0) > 3.25)).toEqual([]);
  });
  it("draws no step in the plane of the wall that closes the back of the hole", () => {
    const behind = requirePresent(open.get("concrete"), "concrete");
    const across = [18.2, 19, 20, 21, 21.8].flatMap((z) => [3.3, 4.2, 4.6, 4.8, 4.95].flatMap((y) => new Raycaster(new Vector3(9, y, z), new Vector3(1, 0, 0), 0, 0.7).intersectObject(behind)));
    expect(across).toEqual([]);
  });
  it("puts the aisles where they are asked for", () => {
    expect(openHeight("lightMetal", 2.95, 20)).toBeUndefined();
    expect([28, 30, 34].every((z) => Array.from({ length: 8 }, (_, step) => openHeight("lightMetal", 2 + step * 0.1, z)).some((height) => height !== undefined))).toBe(true);
  });
});

describe("decks along a bent back wall", () => {
  const path = [{ x: 0, z: 10 }, { x: 10, z: 0 }, { x: 30, z: 0 }];
  it("share their corner edge so no gap opens at the bend", () => {
    const [first, second] = decksAlong(path, { back: 2, front: 8 });
    expect(first?.back[1]).toEqual(second?.back[0]);
    expect(first?.front[1]).toEqual(second?.front[0]);
  });
  it("stay in front of the wall", () => {
    const [, second] = decksAlong(path, { back: 2, front: 8 });
    expect(second?.back[1].z).toBeCloseTo(2);
    expect(second?.front[1].z).toBeCloseTo(8);
  });
  it("shrink to their nearest corner when they lie wholly beyond the line", () => {
    expect(clippedSouthOf([{ x: 0, z: 10 }, { x: 10, z: 6 }], 4)).toEqual([{ x: 10, z: 6 }, { x: 10, z: 6 }]);
  });
  it("can be cut off along a line", () => {
    const [cut] = clippedSouthOf([{ x: 0, z: 10 }, { x: 10, z: 0 }], 4);
    expect(cut.z).toBeCloseTo(4);
    expect(cut.x).toBeCloseTo(6);
  });
});
