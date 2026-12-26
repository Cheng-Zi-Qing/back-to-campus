import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addRustication, rusticBlocks } from "./rusticatedWall";
import type { RusticBlock, Rustication } from "./rusticatedWall";

const WALL: Rustication = { from: 0, to: 12, bottom: -1, head: 1.4, top: 2.4, pitch: 0.48, stone: "castPanel", openings: [{ x: 3, width: 2.4 }, { x: 9, width: 2.4 }] };
const spanOf = ({ outline }: RusticBlock) => ({ left: Math.min(...outline.map(([x]) => x)), right: Math.max(...outline.map(([x]) => x)), low: Math.min(...outline.map(([, y]) => y)), high: Math.max(...outline.map(([, y]) => y)) });

describe("a ground floor of deep cut stone courses", () => {
  it("leaves every opening free below its head", () => {
    const beside = rusticBlocks(WALL).map(spanOf).filter(({ high }) => high <= WALL.head);
    expect(beside.length).toBeGreaterThan(0);
    for (const { left, right } of beside) for (const { x, width } of WALL.openings) expect(right <= x - width / 2 || left >= x + width / 2).toBe(true);
  });

  it("puts a keystone over the middle of a window and two wedges on each side", () => {
    const above = rusticBlocks(WALL).filter((block) => spanOf(block).low >= WALL.head - 0.01 && spanOf(block).left < 6 && spanOf(block).high > 2.3);
    expect(above).toHaveLength(5);
    const keys = above.filter(({ isKey }) => isKey).map(spanOf);
    expect(keys).toHaveLength(1);
    expect(((keys[0]?.left ?? 0) + (keys[0]?.right ?? 0)) / 2).toBeCloseTo(3);
  });

  it("lets the outer wedges of two windows meet over the middle of the pier", () => {
    const wedges = rusticBlocks(WALL).filter(({ isKey }) => !isKey).map(spanOf).filter(({ high }) => high > 2.3);
    expect(wedges.some(({ right }) => Math.abs(right - 6) < 0.05)).toBe(true);
    expect(wedges.some(({ left }) => Math.abs(left - 6) < 0.05)).toBe(true);
  });

  it("gives a narrow window a keystone with one wedge on each side", () => {
    const above = rusticBlocks({ ...WALL, openings: [{ x: 6, width: 0.9 }] }).filter((block) => spanOf(block).high > 2.3);
    expect(above).toHaveLength(3);
  });

  it("runs the courses straight over a blind recess", () => {
    const above = rusticBlocks({ ...WALL, openings: [{ x: 6, width: 0.6, isBlind: true }] }).map(spanOf).filter(({ low }) => low >= WALL.head - 0.01);
    expect(above).toHaveLength(2);
    for (const { left, right } of above) expect([left, right]).toEqual([0, 12]);
  });

  it("keeps room for columns beside a door, below the fan only", () => {
    const blocks = rusticBlocks({ ...WALL, openings: [{ x: 6, width: 2, clear: 3.4 }] }).map(spanOf);
    for (const { left, right } of blocks.filter(({ high }) => high <= WALL.head)) expect(right <= 4.3 || left >= 7.7).toBe(true);
    expect(blocks.some(({ low, right }) => low >= WALL.head - 0.01 && Math.abs(right - 5) < 0.05)).toBe(true);
  });

  it("stands proud of the wall, the keystones a little more", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addRustication(kit, facadeFrame({ x: 0, z: 0 }, { x: 0, z: 12 }), WALL);
    const box = new Box3().setFromBufferAttribute(kit.build().get("castPanel")?.getAttribute("position") as never);
    expect(box.max.x).toBeCloseTo(0.12);
    expect(box.min.x).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(WALL.top);
  });
});
