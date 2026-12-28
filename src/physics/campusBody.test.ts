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

  it.each([["walking", false], ["skating", true]])("never stops for nothing while %s over open ground", async (_, isRunning) => {
    const SETTLED_TICKS = 60;
    const terrain = groundOf((x, z) => 8 + 0.02 * Math.sin(x * 0.7) + 0.015 * Math.cos(z * 0.9 + x * 0.3));
    const body = await open(terrain);
    const stops = Array.from({ length: 12 }, (_unused, turn) => (turn / 12) * Math.PI * 2 + 0.005).flatMap((heading) => {
      let before = body.place({ x: Math.sin(heading) * 45, y: 9, z: Math.cos(heading) * 45 });
      const speeds = Array.from({ length: isRunning ? 400 : 1000 }, () => {
        const here = body.step({ ...STILL, forward: 1, isRunning, heading });
        const speed = Math.hypot(here.x - before.x, here.z - before.z) / TICK;
        before = here;
        return speed;
      }).slice(SETTLED_TICKS);
      return speeds.filter((speed, tick) => tick > 0 && speed < (speeds[tick - 1] ?? 0) * 0.6);
    });
    expect(stops).toEqual([]);
  });

  it("does not walk up a slope of 60 degrees", async () => {
    const body = await open(groundOf(rampOf(1.73)));
    expect(walkEast(body, { x: -2, y: 0, z: 0 }, { seconds: 8 }).y).toBeLessThan(1);
  });

  it.each([1.45, 1.73, 2.5])("does not climb a slope of %s step by step, straight on or at an angle", async (slope) => {
    const body = await open(groundOf(rampOf(slope)));
    expect(walkEast(body, { x: -2, y: 0, z: 0 }, { seconds: 8 }).y).toBeLessThan(1);
    expect(walkEast(body, { x: -2, y: 0, z: 0 }, { seconds: 8, heading: EAST + 0.6 }).y).toBeLessThan(1);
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

  it.each([0.1, 0.2, 0.25, 0.29, 0.32])("walks onto a step of %s m, straight on and at an angle, and from a standstill beside it", async (y) => {
    const body = await open(flat, [{ kind: "slab", from: { x: 2, y, z: 0 }, to: { x: 30, y, z: 0 }, width: 40 }]);
    expect(walkEast(body, { x: 0, y: 0, z: 0 }, { seconds: 4 }).y).toBeCloseTo(y, 1);
    expect(walkEast(body, { x: 0, y: 0, z: 0 }, { seconds: 5, heading: EAST + 0.6 }).y).toBeCloseTo(y, 1);
    expect(walkEast(body, { x: 1.7, y: 0, z: 0 }, { seconds: 3 }).y).toBeCloseTo(y, 1);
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

  describe("on the board", () => {
    const rideEast = (body: CampusBody, seconds: number): Spot => walkEast(body, { x: -40, y: 0, z: 0 }, { seconds, isRunning: true });
    const way = (body: CampusBody): string => body.movement().way;

    it("rolls over a kerb, and gets off at stairs", async () => {
      const kerb = await open(flat, [{ kind: "slab", from: { x: -20, y: 0.15, z: 0 }, to: { x: 60, y: 0.15, z: 0 }, width: 8 }]);
      expect(rideEast(kerb, 4).y).toBeCloseTo(0.15, 1);
      expect(way(kerb)).toBe("board");
      const steps = Array.from({ length: 6 }, (_, step): Solid => ({ kind: "slab", from: { x: -20 + step * 0.35, y: (step + 1) * 0.16, z: 0 }, to: { x: 60, y: (step + 1) * 0.16, z: 0 }, width: 8 }));
      const stairs = await open(flat, steps);
      let here = stairs.place({ x: -40, y: 0, z: 0 });
      const ways = Array.from({ length: 300 }, () => {
        here = stairs.step({ ...STILL, forward: 1, isRunning: true });
        return here.x > -19.6 && here.x < -18.6 ? way(stairs) : undefined;
      });
      expect(ways).toContain("foot");
      expect(here.y).toBeCloseTo(0.96, 1);
    });

    it("loses its speed at a wall and only the part into it when it grazes one", async () => {
      const wall: Solid = { kind: "wall", ring: [[0, -60], [2, -60], [2, 60], [0, 60]], foot: -1, top: 4 };
      const head = await open(flat, [wall]);
      rideEast(head, 5);
      expect(way(head)).toBe("foot");
      const grazing = await open(flat, [wall]);
      let here = grazing.place({ x: -6, y: 0, z: -40 });
      for (let tick = 0; tick < 240; tick++) here = grazing.step({ ...STILL, forward: 1, isRunning: true, heading: Math.PI + 0.25 });
      expect(here.x).toBeLessThan(0);
      expect(here.z).toBeGreaterThan(-15);
      expect(way(grazing)).toBe("board");
    });

    it("flies off an edge and lands rolling", async () => {
      const body = await open(flat, [{ kind: "slab", from: { x: -60, y: 0.8, z: 0 }, to: { x: -20, y: 0.8, z: 0 }, width: 8 }]);
      body.place({ x: -45, y: 0.8, z: 0 });
      const ways = Array.from({ length: 300 }, () => { body.step({ ...STILL, forward: 1, isRunning: true }); return way(body); });
      expect(ways.filter((now, index) => now !== ways[index - 1])).toEqual(["foot", "board", "air", "board"]);
    });
  });

  describe("as a hawk", () => {
    const over = { west: -10, east: 10 } as const;
    const topAt = (x: number): number => (x > over.west && x < over.east ? 8 : Number.NEGATIVE_INFINITY);
    const soar = (body: CampusBody, seconds: number, input: Partial<BodyInput>): Spot => Array.from({ length: Math.round(seconds / TICK) }).reduce<Spot>(() => body.step({ ...STILL, ...input }), body.step({ ...STILL, transforms: body.movement().way !== "hawk" }));

    it("is stopped by the same walls as on foot", async () => {
      const body = await open(flat, [{ kind: "wall", ring: [[3, -30], [4, -30], [4, 30], [3, 30]], foot: -1, top: 40 }]);
      body.place({ x: -5, y: 0, z: 0 });
      expect(soar(body, 3, { forward: 1, isRunning: true }).x).toBeLessThan(3);
    });

    it("lands on a roof, and walks off its edge", async () => {
      const body = await createCampusBody({ terrain: flat, solids: [], waterLevel: DRY, topAt });
      body.place({ x: -20, y: 0, z: 0 });
      soar(body, 2, { up: 1 });
      soar(body, 2.6, { forward: 1 });
      const landed = soar(body, 4, { up: -1 });
      expect(landed.y).toBeCloseTo(8, 1);
      expect(body.movement().way).toBe("foot");
      let here = landed;
      for (let tick = 0; tick < 900; tick++) here = body.step({ ...STILL, forward: 1 });
      expect(here.x).toBeGreaterThan(10);
      expect(here.y).toBeCloseTo(0, 1);
    });

    const CHEST = 1.15;
    const crownAt = (x: number, { from, to, radius }: Readonly<{ from: number; to: number; radius: number }>): Solid => ({
      kind: "crown", x, z: 0, radius, corners: () => [from, to].flatMap((y) => Array.from({ length: 12 }, (_, step) => [x + Math.cos((step * Math.PI) / 6) * radius, y, Math.sin((step * Math.PI) / 6) * radius] as const)),
    });
    const crown = crownAt(10, { from: 3, to: 9, radius: 3 });

    it("does not fly through the crown of a tree", async () => {
      const body = await open(flat, [crown]);
      body.place({ x: 0, y: 0, z: 0 });
      soar(body, 1.2, { up: 1 });
      const chests = Array.from({ length: 180 }, () => body.step({ ...STILL, forward: 1, isRunning: true })).map(({ x, y, z }) => ({ out: Math.hypot(x - 10, z), high: y + CHEST }));
      expect(Math.min(...chests.filter(({ high }) => high > 3 && high < 9).map(({ out }) => out))).toBeGreaterThan(3.4);
    });

    it("walks under a crown as a person", async () => {
      const body = await open(flat, [crown]);
      expect(walkEast(body, { x: 0, y: 0, z: 0 }, { seconds: 10 }).x).toBeGreaterThan(15);
    });

    it("finds the way out when it turns into a hawk within a crown", async () => {
      const body = await open(flat, [crownAt(0, { from: 0, to: 6, radius: 2 })]);
      body.place({ x: 0, y: 0, z: 0 });
      soar(body, 0.2, { up: 1 });
      expect(soar(body, 2, { forward: 1 }).x).toBeGreaterThan(4);
    });

    it("keeps the room of its folded wings beside a wall, also after turning into a hawk close to it", async () => {
      const wall: Solid = { kind: "wall", ring: [[2, -30], [3, -30], [3, 30], [2, 30]], foot: -1, top: 40 };
      const body = await open(flat, [wall]);
      body.place({ x: 1.65, y: 0, z: 0 });
      soar(body, 1, { up: 1 });
      expect(body.step(STILL).x).toBeLessThan(1.4);
      expect(soar(body, 2, { forward: 1, isRunning: true }).x).toBeLessThan(1.4);
      expect(soar(body, 1.5, { forward: -1 }).x).toBeLessThan(-1);
    });

    it("skims over water as a hawk and swims only as a person", async () => {
      const body = await open(groundOf(() => -4), [], 0);
      body.place({ x: 0, y: 3, z: 0 });
      expect(soar(body, 5, { up: -1 }).y).toBeCloseTo(0, 1);
      expect(body.movement().way).toBe("hawk");
      body.step({ ...STILL, transforms: true });
      for (let tick = 0; tick < 120; tick++) body.step(STILL);
      expect(body.movement().way).toBe("water");
    });
  });
});
