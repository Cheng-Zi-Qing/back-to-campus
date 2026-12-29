import { describe, expect, it } from "vitest";
import { openWays } from "./openWays.mjs";

const wall = (x, z) => ({ x, z, kind: "a wall across the walk", detail: "footway" });

describe("ways that cannot be walked", () => {
  it("counts one place once", () => {
    expect(openWays([wall(0, 0), wall(2, 0), wall(30, 0)], [])).toHaveLength(2);
  });

  it("judges nothing beyond the edge of the ground", () => {
    const ground = { west: -100, east: 100, north: -100, south: 100 };
    expect(openWays([wall(0, 0), wall(0, 104)], [], [], ground)).toEqual([wall(0, 0)]);
  });

  it("counts one place once also after places beyond the edge", () => {
    const ground = { west: -100, east: 100, north: -100, south: 100 };
    expect(openWays([wall(0, 104), wall(0, 110), wall(0, 0), wall(2, 0)], [], [], ground)).toHaveLength(1);
  });

  it("lets a way arrive at a door or a garage gate that is drawn there, and nowhere else", () => {
    const entrances = [[3, 0]];
    expect(openWays([wall(0, 0), wall(30, 0)], [], entrances)).toEqual([wall(30, 0)]);
    expect(openWays([{ ...wall(0, 0), kind: "a sudden drop" }], [], entrances)).toHaveLength(1);
  });

  it("leaves out a walk that is really indoors, when there is evidence", () => {
    expect(openWays([wall(0, 0)], [{ x: 1, z: 0, evidence: "Street View 2024-06: a glass door" }])).toEqual([]);
    expect(() => openWays([wall(0, 0)], [{ x: 1, z: 0 }])).toThrow("no evidence");
  });
});
