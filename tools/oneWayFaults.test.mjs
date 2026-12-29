import { describe, expect, it } from "vitest";
import { createCampusBody } from "../src/physics/campusBody";
import { bothWays, oneWayFaults } from "./oneWayFaults.mjs";

const area = { west: -64, east: 64, north: -64, south: 64 };
const DRY = -100;
const route = { what: "footway", width: 2, points: [{ x: -8, z: 0 }, { x: 8, z: 0 }] };
const worldOf = async (heightAt, solids = []) => {
  const body = await createCampusBody({ terrain: { area, heightAt }, solids, waterLevel: DRY });
  return { body: { ...body, place: ({ x, z, y }) => body.place({ x, z, y: y ?? body.surfaceBelow({ x, y: Number.POSITIVE_INFINITY, z }) }) }, groundAt: heightAt };
};
const flat = () => 0;
const platform = (y, fromX = 0) => ({ kind: "slab", from: { x: fromX, y, z: 0 }, to: { x: 20, y, z: 0 }, width: 6 });
const flightTo = (count, rise, tread = 0.3) => Array.from({ length: count }, (_, step) => platform((step + 1) * rise, step * tread));

describe("a route walked both ways", () => {
  it("reports a step that is too high going up and fine going down", async () => {
    const faults = oneWayFaults(await worldOf(flat, [platform(0.6)]), [route]);
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({ kind: "free in one direction only", detail: expect.stringMatching(/walking east stops before 0\.6\d? m up, walking west is free/) });
    expect(Math.abs(faults[0].x)).toBeLessThan(1);
  });

  it("names the other direction when the route is drawn the other way round", async () => {
    const back = { ...route, points: route.points.toReversed() };
    expect(oneWayFaults(await worldOf(flat, [platform(0.6)]), [back])).toMatchObject([{ detail: expect.stringContaining("walking east stops") }]);
  });

  it("reports the lowest of several steps when the ground before it lies too deep", async () => {
    const sunk = (x) => (x < 2 ? -0.6 : 0);
    expect(oneWayFaults(await worldOf(sunk, flightTo(3, 0.15)), [route])).toHaveLength(1);
  });

  it("reports a drop one can fall down but not come up again", async () => {
    expect(oneWayFaults(await worldOf(flat, [platform(1.2)]), [route])).toMatchObject([{ detail: expect.stringContaining("1.20 m up") }]);
  });

  it("is quiet on level ground, a kerb, a hill and a normal stair", async () => {
    expect(oneWayFaults(await worldOf(flat), [route])).toEqual([]);
    expect(oneWayFaults(await worldOf(flat, [platform(0.15)]), [route])).toEqual([]);
    expect(oneWayFaults(await worldOf((x) => Math.max(0, x) * 0.4), [route])).toEqual([]);
    expect(oneWayFaults(await worldOf(flat, flightTo(8, 0.16)), [route])).toEqual([]);
  });

  it("finds the step right behind a wall as well", async () => {
    const wall = { kind: "wall", ring: [[-2, -6], [-0.9, -6], [-0.9, 6], [-2, 6]], foot: -1, top: 4 };
    const world = { ...(await worldOf(flat, [wall, platform(0.6, 0.6)])), isWalledAt: ({ x }) => x > -2 && x < -0.9 };
    expect(oneWayFaults(world, [route])).toHaveLength(1);
  });

  it("arrives when a drawn face at the very end keeps the body off the last half step", async () => {
    const corners = [[8.1, 0, -3], [8.1, 3, -3], [8.1, 3, 3], [8.1, 0, -3], [8.1, 3, 3], [8.1, 0, 3]].flat();
    const face = { kind: "shape", corners: Float32Array.from(corners) };
    expect(oneWayFaults(await worldOf(flat, [platform(0.3, 6.5), face]), [route])).toEqual([]);
  });

  it("does not begin inside a bed beside the way, from which the step could be reached", async () => {
    const bed = { kind: "slab", from: { x: -20, y: 0.7, z: 1.6 }, to: { x: 20, y: 0.7, z: 1.6 }, width: 2.4 };
    expect(oneWayFaults(await worldOf(flat, [platform(0.6), bed]), [{ ...route, width: 3 }])).toHaveLength(1);
  });

  it("leaves a wall that stops both ways to the check of walls", async () => {
    const wall = { kind: "wall", ring: [[1, -6], [1.4, -6], [1.4, 6], [1, 6]], foot: -1, top: 4 };
    expect(oneWayFaults(await worldOf(flat, [platform(0.6), wall]), [route])).toEqual([]);
  });

  it("does not mind a high step when there is a way up beside it within the width of the route", async () => {
    const ramp = { kind: "slab", from: { x: -4, y: 0, z: 0.9 }, to: { x: 0, y: 0.6, z: 0.9 }, width: 1.2 };
    expect(oneWayFaults(await worldOf(flat, [platform(0.6), ramp]), [{ ...route, width: 3 }])).toEqual([]);
  });

  it("stays on the floor it walks on when another floor lies above", async () => {
    const above = { kind: "slab", from: { x: -20, y: 4, z: 0 }, to: { x: 20, y: 4, z: 0 }, width: 6 };
    expect(oneWayFaults(await worldOf(flat, [platform(0.6), above]), [{ ...route, startY: 0 }])).toHaveLength(1);
  });

  it("does not fall from a bridge that only crosses where the route begins", async () => {
    const crossing = { kind: "slab", from: { x: -8, y: 3, z: -20 }, to: { x: -8, y: 3, z: 20 }, width: 3 };
    expect(oneWayFaults(await worldOf(flat, [crossing]), [route])).toEqual([]);
  });

  it("does not begin inside a wall, where nothing stops a body on its way out", async () => {
    const wall = { kind: "wall", ring: [[-2, -6], [-0.9, -6], [-0.9, 6], [-2, 6]], foot: -1, top: 4 };
    const kerb = platform(0.3, 1.8);
    const world = { ...(await worldOf(flat, [wall, kerb])), isWalledAt: ({ x }) => x > -2 && x < -0.9 };
    expect(oneWayFaults(world, [route])).toEqual([]);
  });
});

describe("the end of a deck above the ground", () => {
  const deckOf = (y) => bothWays({ lines: [], decks: [{ kind: "path", width: 3, points: [{ x: 0, y, z: 0 }, { x: 10, y, z: 0 }] }] });
  const rampTo = (y) => ({ kind: "slab", from: { x: -3, y: 0, z: 2.5 }, to: { x: 0, y, z: 2.5 }, width: 0.9 });
  const roomWall = (west, north, east, south) => ({ kind: "wall", ring: [[west, north], [east, north], [east, south], [west, south]], foot: -1, top: 4 });
  const room = [roomWall(-4.4, -3.6, 11, -3.2), roomWall(-4.4, 3.2, 11, 3.6), roomWall(-4.4, -3.6, -4, 3.6), roomWall(10.6, -3.6, 11, 3.6)];

  it("is the edge of a terrace when it is higher than any step and another way leads up", async () => {
    const faults = oneWayFaults(await worldOf(flat, [platform(1.2), rampTo(1.2), ...room]), deckOf(1.2));
    expect(faults).toMatchObject([{ kind: "edge of a terrace with another way up" }]);
  });

  it("is a fault when nothing else leads up", async () => {
    expect(oneWayFaults(await worldOf(flat, [platform(1.2), ...room]), deckOf(1.2))).toMatchObject([{ kind: "free in one direction only" }]);
  });

  it("is a fault when it is a step that is only a little too high, whatever else leads up", async () => {
    expect(oneWayFaults(await worldOf(flat, [platform(0.6), rampTo(0.6), ...room]), deckOf(0.6))).toMatchObject([{ kind: "free in one direction only" }]);
  });

  it("does not go on behind a wall that closes the deck", async () => {
    const end = { kind: "wall", ring: [[-0.3, -8], [0, -8], [0, 8], [-0.3, 8]], foot: -3, top: 4 };
    const pit = (x) => (x < -1.5 ? -1 : 0);
    const world = { ...(await worldOf(pit, [end])), isWalledAt: ({ x }) => x > -0.3 && x < 0 };
    expect(oneWayFaults(world, deckOf(0))).toEqual([]);
  });

  it("is never excused on a mapped way", async () => {
    expect(oneWayFaults(await worldOf(flat, [platform(1.2), rampTo(1.2)]), [route])).toMatchObject([{ kind: "free in one direction only" }]);
  });
});

describe("the routes of a campus", () => {
  const line = { kind: "footway", width: 2, points: [[0, 0], [5, 0]] };

  it("walks mapped ways and the decks of crafted buildings, but no tunnel and no big road", () => {
    const deck = { kind: "path", width: 3, points: [{ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 4 }] };
    const routes = bothWays({ lines: [line, { ...line, tunnel: true }, { ...line, kind: "primary" }], decks: [deck] });
    expect(routes.map(({ what }) => what)).toEqual(["footway", "deck of a building"]);
  });

  it("does not take a planted bed for a way", () => {
    expect(bothWays({ lines: [], decks: [{ kind: "path", isBed: true, width: 1, points: [{ x: 0, y: 0.5, z: 0 }, { x: 4, y: 0.5, z: 0 }] }] })).toEqual([]);
  });

  it("begins well on the deck, not on the ground under its edge", async () => {
    const deck = { kind: "path", width: 3, points: [{ x: 0.0499, y: 3, z: 0 }, { x: 10, y: 3, z: 0 }] };
    const rails = [-0.1, 10].map((x) => ({ kind: "fence", from: { x, y: 3, z: -4 }, to: { x, y: 3, z: 4 } }));
    const under = (x) => Math.max(0, Math.min(2, x)) * 0.5;
    expect(oneWayFaults(await worldOf(under, [{ kind: "slab", from: { x: 0.0499, y: 3, z: 0 }, to: { x: 10, y: 3, z: 0 }, width: 6 }, ...rails]), bothWays({ lines: [], decks: [deck] }))).toEqual([]);
  });

  it("walks on past both ends of a deck, onto the ground before it", async () => {
    const deck = { kind: "path", width: 3, points: [{ x: 0, y: 0.6, z: 0 }, { x: 10, y: 0.6, z: 0 }] };
    const routes = bothWays({ lines: [], decks: [deck] });
    const faults = oneWayFaults(await worldOf(flat, [platform(0.6)]), routes);
    expect(faults).toHaveLength(1);
  });

  it("ends where a floating dock ends over the water, but not over dry ground", async () => {
    const river = () => -0.4;
    const dock = { kind: "path", width: 3, points: [{ x: 0, y: 0.3, z: 0 }, { x: 10, y: 0.3, z: 0 }] };
    const world = await worldOf(river, [{ kind: "slab", from: dock.points[0], to: dock.points[1], width: 3 }]);
    const routes = bothWays({ lines: [], decks: [dock] });
    expect(oneWayFaults(world, routes)).not.toEqual([]);
    expect(oneWayFaults({ ...world, waterLevel: 0 }, routes)).toEqual([]);
  });
});
