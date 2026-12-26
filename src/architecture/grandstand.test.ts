import { Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { paperEdges } from "../inspect/paperEdges";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { addSeating, clippedSouthOf, decksAlong, seatsIn, standEnd, steppedSeams } from "./grandstand";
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

describe("a grandstand cut off along a line across its rows", () => {
  const SLANTED: SeatingBlock = { ...BLOCK, front: [{ x: 0, z: 0 }, { x: 0, z: 40 }], back: [{ x: 16, z: 10 }, { x: 16, z: 50 }], cutSouthAt: 34, walls: [false, true] };
  const cut = new Map([...partsOf(SLANTED)].map(([name, geometry]) => [name, new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))]));
  const over = (name: FacadeMaterial, x: number, z: number): number | undefined => new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(requirePresent(cut.get(name), name))[0]?.point.y;

  it("carries every row right up to the line and none beyond it", () => {
    for (const x of [1, 6, 11, 15]) {
      expect(over("concrete", x, 33.6)).toBeGreaterThan(1);
      expect(over("concrete", x, 34.2)).toBeUndefined();
    }
  });
  it("puts no bench and no seat beyond the line", () => {
    expect(seatsIn(SLANTED).every(({ z }) => z < 34)).toBe(true);
    expect(seatsIn(SLANTED).length).toBeGreaterThan(seatsIn({ ...SLANTED, cutSouthAt: 25 }).length);
  });
  it("closes the cut with a wall that climbs with the rows", () => {
    const end = standEnd(SLANTED, 1);
    expect(end.every(({ z }) => Math.abs(z - 34) < 1e-6)).toBe(true);
    expect(end[0]?.y).toBeCloseTo(1);
    expect(end.at(-1)?.y).toBeCloseTo(9);
  });
  it("starts the wall where the first row reaches the line when the front lies wholly beyond it", () => {
    const end = standEnd({ ...SLANTED, front: [{ x: 0, z: 36 }, { x: 0, z: 76 }], back: [{ x: 16, z: 20 }, { x: 16, z: 60 }], cutSouthAt: 34 }, 1);
    expect(end.every(({ z }) => Math.abs(z - 34) < 1e-6)).toBe(true);
    expect(end[0]?.x).toBeCloseTo(2);
    expect(end[0]?.y).toBeCloseTo(1.75);
  });
  it("follows its own end first where that lies in front of the line", () => {
    const end = standEnd({ ...SLANTED, cutSouthAt: 45 }, 1);
    expect(end[0]?.z).toBeCloseTo(40);
    expect(end.at(-1)?.z).toBeCloseTo(45);
    expect(end.some(({ x, z }) => Math.abs(x - 8) < 1e-6 && Math.abs(z - 45) < 1e-6)).toBe(true);
  });
});

describe("the walls of a grandstand", () => {
  it("have a thickness one can see from above", () => {
    expect([0.05, 0.2].map((z) => heightOf("precast", 8, z) ?? 0).every((height) => height > 5)).toBe(true);
  });
  it("leave no paper-thin edge behind the last row or in front of an opening", () => {
    const parts = partsOf({ ...BLOCK, openings: [{ along: 0.5, wide: 4, depth: [0.4, 0.6], floor: 3.2 }] });
    const faults = paperEdges([...parts].map(([material, geometry]) => ({ material, geometry })), () => -50);
    expect(faults.map(({ material, open, y }) => `${material} ${open.toFixed(1)} m at ${y.toFixed(1)}`)).toEqual([]);
  });
  it("can stand along the front too, above the first row", () => {
    const fronted = partsOf({ ...BLOCK, frontParapet: 0.8 }).get("redBrick");
    const wall = new Mesh(fronted, new MeshBasicMaterial({ side: DoubleSide }));
    const first = heightOf("concrete", 0.4, 10.3) ?? 0;
    expect(new Raycaster(new Vector3(0.1, 100, 10.3), new Vector3(0, -1, 0)).intersectObject(wall)[0]?.point.y).toBeCloseTo(first + 0.8);
  });
});

describe("two blocks that meet at a bend", () => {
  const seam = [{ x: 0, z: 0 }, { x: 0, z: 20 }] as const;
  const rake = [{ share: 0, y: 2 }, { share: 1, y: 12 }];
  const shared = { profile: rake, foot: { front: 0, sides: 0 }, walls: [false, false] } as const;
  const west: SeatingBlock = { ...shared, front: [{ x: -20, z: 0 }, seam[0]], back: [{ x: -20, z: 20 }, seam[1]] };
  const east: SeatingBlock = { ...shared, front: [seam[0], { x: 12, z: -4 }], back: [seam[1], { x: 30, z: 8 }] };

  it("are reported when their steps have different heights along the seam", () => {
    expect(steppedSeams([west, east])).toEqual([{ x: 0, z: 10, rows: [25, 23] }]);
  });

  it("have the same steps once they are given the same number of rows", () => {
    expect(steppedSeams([west, { ...east, rows: 25 }])).toEqual([]);
  });

  it("keep every row on the plan of its own block", () => {
    const rowsOfSeats = new Set(seatsIn({ ...east, rows: 25 }).map(({ y }) => y));
    expect(rowsOfSeats.size).toBe(25);
  });

  it("are left alone when they only touch at one end", () => {
    const beyond: SeatingBlock = { ...shared, front: [seam[1], { x: 20, z: 20 }], back: [{ x: 0, z: 33 }, { x: 20, z: 33 }] };
    expect(steppedSeams([west, beyond])).toEqual([]);
  });
});
