import { describe, expect, it } from "vitest";
import { wallFoot } from "./wallFoot";

const ring: [number, number][] = [[0, 0], [30, 0], [30, 20], [0, 20]];

describe("the foot of a wall", () => {
  it("lies under the floor on level ground", () => {
    expect(wallFoot({ ground: 5, ring }, () => 5)).toBe(2);
  });

  it("goes down to the lowest ground beside the walls on a steep slope", () => {
    expect(wallFoot({ ground: 5, ring }, (x) => 5 - x * 0.3)).toBeLessThan(-4);
  });
});
