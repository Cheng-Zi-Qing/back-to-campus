import { describe, expect, it } from "vitest";
import type { HeightGrid } from "../world/heightGrid";
import { createCampusBody } from "./campusBody";
import type { BodyInput, CampusBody, Spot } from "./campusBody";
import type { Solid } from "./solids";

const TICK = 1 / 60;
const EAST = -Math.PI / 2;
const STILL: BodyInput = { forward: 0, right: 0, heading: EAST, isRunning: false, isJumping: false, seconds: TICK };
const area = { west: -64, east: 64, north: -64, south: 64 };
const DRY = -100;

const groundOf = (heightAt: HeightGrid["heightAt"]): HeightGrid => ({ area, heightAt });
const flat = groundOf(() => 0);
const open = (terrain: HeightGrid, solids: readonly Solid[] = [], waterLevel = DRY): Promise<CampusBody> => createCampusBody({ terrain, solids, waterLevel });
function walkEast(body: CampusBody, from: Spot, { seconds, ...input }: Partial<BodyInput> & Readonly<{ seconds: number }>): Spot {
  let here = body.place(from);
  for (let tick = 0; tick < seconds / TICK; tick++) here = body.step({ ...STILL, forward: 1, ...input });
  return here;
}
const rampOf = (slope: number) => (x: number): number => Math.min(6, Math.max(0, x)) * slope;

describe("a body on the campus", () => {
  it.each([0.2, 0.5, 0.7, 0.8, 1])("walks up a slope of %s in the terrain", async (slope) => {
    const body = await open(groundOf(rampOf(slope)));
    const here = walkEast(body, { x: -2, y: 0, z: 0 }, { seconds: 30 });
    expect(here.x).toBeGreaterThan(6);
    expect(here.y).toBeCloseTo(6 * slope, 0);
  });

  it.each([0.5, 0.7, 0.8])("walks up a slab of slope %s", async (slope) => {
    const body = await open(flat, [{ kind: "slab", from: { x: 0, y: 0, z: 0 }, to: { x: 6, y: 6 * slope, z: 0 }, width: 3 }, { kind: "slab", from: { x: 6, y: 6 * slope, z: 0 }, to: { x: 30, y: 6 * slope, z: 0 }, width: 3 }]);
    const here = walkEast(body, { x: -2, y: 0, z: 0 }, { seconds: 16 });
    expect(here.x).toBeGreaterThan(6);
    expect(here.y).toBeCloseTo(6 * slope, 0);
  });

  it("does not walk up a slope of 60 degrees", async () => {
    const body = await open(groundOf(rampOf(1.73)));
    expect(walkEast(body, { x: -2, y: 0, z: 0 }, { seconds: 8 }).y).toBeLessThan(1);
  });

  it("slides down a slope of 60 degrees when it stands still", async () => {
    const body = await open(groundOf(rampOf(1.73)));
    const here = walkEast(body, { x: 3, y: 3 * 1.73, z: 0 }, { seconds: 4, forward: 0 });
    expect(here.y).toBeLessThan(1);
  });

  it("stands still on a slope of 30 degrees", async () => {
    const body = await open(groundOf(rampOf(0.577)));
    const here = walkEast(body, { x: 3, y: 3 * 0.577, z: 0 }, { seconds: 4, forward: 0 });
    expect(here.x).toBeCloseTo(3, 1);
  });

  it("steps onto a kerb but not onto a wall of half a metre", async () => {
    const ledge = (y: number): Solid => ({ kind: "slab", from: { x: 2, y, z: 0 }, to: { x: 30, y, z: 0 }, width: 4 });
    expect(walkEast(await open(flat, [ledge(0.15)]), { x: 0, y: 0, z: 0 }, { seconds: 3 }).y).toBeCloseTo(0.15, 1);
    expect(walkEast(await open(flat, [ledge(0.5)]), { x: 0, y: 0, z: 0 }, { seconds: 3 }).x).toBeLessThan(2);
  });

  it("is stopped by a trunk and slides past it when it stands to one side", async () => {
    const trunk = (z: number): Solid => ({ kind: "post", what: "tree", x: 3, z, radius: 0.3, foot: -1, top: 3 });
    expect(walkEast(await open(flat, [trunk(0)]), { x: 0, y: 0, z: 0 }, { seconds: 4 }).x).toBeLessThan(3);
    expect(walkEast(await open(flat, [trunk(0.4)]), { x: 0, y: 0, z: 0 }, { seconds: 5 }).x).toBeGreaterThan(5);
  });

  it("jumps and lands on the same ground", async () => {
    const body = await open(flat);
    walkEast(body, { x: 0, y: 0, z: 0 }, { seconds: 0.2, forward: 0 });
    const heights = Array.from({ length: 60 }, (_, tick) => body.step({ ...STILL, isJumping: tick === 0 }).y);
    expect(Math.max(...heights)).toBeGreaterThan(0.3);
    expect(heights.at(-1)).toBeCloseTo(0, 1);
    expect(body.footing().isGrounded).toBe(true);
  });

  it("floats in deep water and gets out again over a bank", async () => {
    const body = await open(groundOf((x) => Math.max(-4, Math.min(0, (x - 6) * 0.5))), [], -0.5);
    const floating = walkEast(body, { x: -10, y: -4, z: 0 }, { seconds: 1 });
    expect(floating.y).toBeGreaterThan(-2);
    expect(walkEast(body, floating, { seconds: 40 }).x).toBeGreaterThan(7);
  });

  it.each([0.02, 0.1, 0.25])("is free to walk when placed %s m from a wall", async (gap) => {
    const house: Solid = { kind: "wall", ring: [[-3, -3], [3, -3], [3, 3], [-3, 3]], foot: -1, top: 4 };
    const body = await open(flat, [house]);
    expect(walkEast(body, { x: 3 + gap, y: 0, z: 0 }, { seconds: 2 }).x).toBeGreaterThan(5);
    expect(walkEast(body, { x: 3 + gap, y: 0, z: 0 }, { seconds: 1, heading: 0 }).z).toBeLessThan(-1);
  });

  const slanted: Solid = { kind: "wall", ring: [[0.78, -0.26], [0.41, 0.79], [-5, -1], [-4, -2]], foot: -1, top: 4 };

  it("is free to walk when placed on the line of a wall", async () => {
    const body = await open(flat, [slanted]);
    expect(walkEast(body, { x: 0.441, y: 0, z: 0.718 }, { seconds: 2 }).x).toBeGreaterThan(2);
  });

  it("is not held by the wall while it walks out slowly beside it", async () => {
    const body = await open(flat, [slanted]);
    body.place({ x: 0.4, y: 0, z: 0.7 });
    for (let tick = 0; tick < 5; tick++) body.step({ ...STILL, forward: 0.3 });
    for (let tick = 0; tick < 60; tick++) body.step(STILL);
    let here = body.step(STILL);
    for (let tick = 0; tick < 120; tick++) here = body.step({ ...STILL, forward: 1 });
    expect(here.x).toBeGreaterThan(2);
  });

  it("is free to walk when placed inside a trunk", async () => {
    const body = await open(flat, [{ kind: "post", what: "tree", x: 0, z: 0, radius: 0.3, foot: -1, top: 3 }]);
    expect(walkEast(body, { x: 0.1, y: 0, z: 0 }, { seconds: 3 }).x).toBeGreaterThan(3);
  });

  it("walks out of a building it was placed in, and not back in", async () => {
    const house: Solid = { kind: "wall", ring: [[-3, -3], [3, -3], [3, 3], [-3, 3]], foot: -1, top: 4 };
    const body = await open(flat, [house]);
    expect(walkEast(body, { x: 0, y: 0, z: 0 }, { seconds: 6 }).x).toBeGreaterThan(5);
    let here = body.step(STILL);
    for (let tick = 0; tick < 300; tick++) here = body.step({ ...STILL, forward: -1 });
    expect(here.x).toBeGreaterThan(3);
  });
});
