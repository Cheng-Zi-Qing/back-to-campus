import { describe, expect, it } from "vitest";
import { edgesAlong } from "./sightlines";

const wall = (distance: number, count: number): number[] => Array.from({ length: count }, () => distance);

describe("edgesAlong", () => {
  it("finds both sides of a pier that stands in front of a wall", () => {
    expect(edgesAlong([...wall(20, 50), ...wall(15, 10), ...wall(20, 50)])).toEqual([{ at: 50, distance: 15 }, { at: 60, distance: 15 }]);
  });

  it("finds no edge on a flat wall or road seen at a slant", () => {
    expect(edgesAlong(Array.from({ length: 200 }, (_, pixel) => 1 / (0.02 + pixel * 0.0004)))).toEqual([]);
  });

  it("ignores a step too small to see in a picture", () => {
    expect(edgesAlong([...wall(20, 30), ...wall(19.99, 30)])).toEqual([]);
  });

  it("finds the outline against the open sky", () => {
    expect(edgesAlong([undefined, undefined, undefined, ...wall(30, 9)])).toEqual([{ at: 3, distance: 30 }]);
  });

  it("finds the corner where the side of an opening turns away from the wall", () => {
    const edges = edgesAlong([...wall(20, 40), ...Array.from({ length: 10 }, (_, step) => 1 / (1 / 20 - (step + 1) * 0.0003)), ...wall(1 / (1 / 20 - 0.003), 40)]);
    expect(edges).toHaveLength(2);
    expect(Math.abs((edges[0]?.at ?? 0) - 40)).toBeLessThanOrEqual(1);
  });
});
