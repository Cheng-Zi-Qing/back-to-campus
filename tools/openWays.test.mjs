import { describe, expect, it } from "vitest";
import { openWays, withoutSeenEdges } from "./openWays.mjs";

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

  it("accepts the open edge of a platform whose drop was seen on a photo, and nothing else beside it", () => {
    const edge = { kind: "free in one direction only", x: 10, z: 0, detail: "deck of a building, walking west stops before 0.47 m up, walking east is free" };
    const steps = { ...edge, detail: "steps, walking west stops before 0.47 m up, walking east is free" };
    const docks = [{ x: 10.5, z: 0.3, evidence: "Street View 2015-10" }];
    expect(withoutSeenEdges([edge], docks)).toEqual([]);
    expect(withoutSeenEdges([steps, { ...edge, x: 14 }], docks)).toHaveLength(2);
    expect(() => withoutSeenEdges([edge], [{ x: 10, z: 0 }])).toThrow("has no evidence");
  });
});
