import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addRockFace, rockGrid } from "./rockFace";
import type { RockFace } from "./rockFace";

const hillAt = ({ x }: Readonly<{ x: number }>): number => Math.min(0, Math.max(-10, -x * 2 - 10));
const face: RockFace = { toe: [{ x: 4, z: 20 }, { x: 4, z: 0 }], into: { x: -1, z: 0 }, reach: 15, bottom: -9, top: () => -2, groundAt: hillAt, random: createSeededRandom(7), tones: ["buffStone", "agedStone"] };

describe("bare rock on a steep bank", () => {
  const grid = rockGrid(face);
  const inner = grid.slice(1, -1).flatMap((column) => column.slice(1, -1));

  it("stands in front of the earth everywhere but along its rim", () => {
    expect(inner.length).toBeGreaterThan(100);
    expect(inner.filter(({ x, y }) => hillAt({ x }) >= y)).toEqual([]);
  });

  it("goes into the earth along its rim, so no edge hangs in the air", () => {
    const rim = [...(grid[0] ?? []), ...(grid.at(-1) ?? []), ...grid.flatMap((column) => [column[0], column.at(-1)].filter((at) => at !== undefined))];
    expect(rim.filter(({ x, y }) => hillAt({ x }) < y)).toEqual([]);
  });

  it("keeps between its bottom and its top and uses every tone", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addRockFace(kit, { ...face, random: createSeededRandom(7) });
    const parts = kit.build();
    expect([...parts.keys()].toSorted()).toEqual(["agedStone", "buffStone"]);
    const box = new Box3();
    for (const geometry of parts.values()) box.union(new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never));
    expect([box.min.y, box.max.y]).toEqual([-9, -2]);
  });
});
