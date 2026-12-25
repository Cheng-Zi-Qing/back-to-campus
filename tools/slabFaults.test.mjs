import { describe, expect, it } from "vitest";
import { brokenJoints, slabFaults, strayWalks } from "./slabFaults.mjs";

const AREA = { west: 0, north: 0 };
const PLAIN = { angle: 0, slab: 1.8, phase: 0 };
const degrees = (count) => (count * Math.PI) / 180;
const halves = (left, right) => ({ area: AREA, columns: 20, rows: 10, paved: new Uint8Array(200).fill(1), layAt: ([x]) => (x < 10 ? left : right) });

describe("slab joints that meet", () => {
  it("passes one grid over the whole paving", () => {
    expect(brokenJoints(halves(PLAIN, PLAIN))).toMatchObject({ paving: 200, broken: 0, turns: 0 });
  });

  it("counts the line where two parallel grids are shifted", () => {
    expect(brokenJoints(halves(PLAIN, { ...PLAIN, phase: 0.9 }))).toMatchObject({ broken: 10, turns: 0 });
  });

  it("counts the line where the slabs turn by a few degrees", () => {
    expect(brokenJoints(halves(PLAIN, { ...PLAIN, angle: degrees(4) })).broken).toBe(10);
  });

  it("allows a real turn, as at a corner where walks meet at a slant", () => {
    expect(brokenJoints(halves(PLAIN, { ...PLAIN, angle: degrees(45) }))).toMatchObject({ broken: 0, turns: 10 });
  });

  it("looks at paving only", () => {
    const lawn = { ...halves(PLAIN, { ...PLAIN, phase: 0.9 }), paved: new Uint8Array(200) };
    expect(brokenJoints(lawn)).toMatchObject({ paving: 0, broken: 0 });
  });

  it("names the place with the most broken joints", () => {
    expect(brokenJoints(halves(PLAIN, { ...PLAIN, phase: 0.9 })).worst[0]).toMatchObject({ meters: 10 });
  });
});

describe("slabs that run with their walk", () => {
  const walks = [{ from: [0, 5], to: [9, 5] }, { from: [12, 0], to: [18, 6] }];

  it("reports a walk whose slabs run another way", () => {
    expect(strayWalks(walks, () => PLAIN)).toMatchObject({ looked: 2, stray: [walks[1]] });
  });

  it("takes slabs square to the walk as running with it", () => {
    expect(strayWalks(walks.slice(0, 1), () => ({ ...PLAIN, angle: degrees(90) })).stray).toEqual([]);
  });
});

describe("the verdict", () => {
  const fine = { paving: 10_000, broken: 100, turns: 0, worst: [] };

  it("passes a campus with few broken joints", () => {
    expect(slabFaults(fine, { looked: 100, stray: [] })).toEqual([]);
  });

  it("fails on many broken joints, on stray walks and on no paving", () => {
    expect(slabFaults({ ...fine, broken: 700 }, { looked: 100, stray: [] })).toHaveLength(1);
    expect(slabFaults(fine, { looked: 100, stray: Array.from({ length: 30 }, () => ({ from: [0, 0], to: [5, 5] })) })).toHaveLength(1);
    expect(slabFaults({ ...fine, paving: 0, broken: 0 }, { looked: 0, stray: [] })).toHaveLength(1);
  });
});
