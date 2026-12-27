import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { rideOn } from "./board";
import type { Ride } from "./board";
import { BOARD } from "./limits";

const NORTH = { x: 0, z: -1 };
const STANDING: Ride = { x: 0, z: 0, kick: 0 };
const flat = { rise: 0, seconds: 1 / 60, isGrounded: true };
const ahead = { heading: 0, push: 1 };

function rideFor(seconds: number, from: Ride, steer: Parameters<typeof rideOn>[1], ground = flat): Ride {
  return Array.from({ length: Math.round(seconds / ground.seconds) }).reduce<Ride>((ride) => rideOn(ride, steer, ground), from);
}
const speedOf = ({ x, z }: Ride): number => Math.hypot(x, z);

describe("riding a skateboard", () => {
  it("gathers speed kick by kick, faster than walking and no faster than one can kick", () => {
    const early = speedOf(rideFor(0.5, STANDING, ahead));
    const late = speedOf(rideFor(12, STANDING, ahead));
    expect(early).toBeGreaterThan(0.5);
    expect(late).toBeGreaterThan(early * 2);
    expect(late).toBeGreaterThan(5);
    expect(late).toBeLessThanOrEqual(BOARD.fastestKick + 0.5);
  });

  it("picks up quickly: running pace after the second kick, close to top speed in four seconds", () => {
    expect(speedOf(rideFor(1.3, STANDING, ahead))).toBeGreaterThan(3);
    expect(speedOf(rideFor(2.5, STANDING, ahead))).toBeGreaterThan(5);
    expect(speedOf(rideFor(4, STANDING, ahead))).toBeGreaterThan(7.4);
  });

  it("is fast: 10 m/s in three seconds and 12 in five on hard ground", () => {
    expect(speedOf(rideFor(3, STANDING, ahead))).toBeGreaterThan(10);
    expect(speedOf(rideFor(5, STANDING, ahead))).toBeGreaterThan(12);
  });

  it("rolls on for a long way without a kick, and stops in the end", () => {
    const rolling = { x: 0, z: -6, kick: 0 };
    expect(speedOf(rideFor(2, rolling, { heading: 0, push: 0 }))).toBeGreaterThan(4.5);
    expect(speedOf(rideFor(60, rolling, { heading: 0, push: 0 }))).toBe(0);
  });

  it("rolls more slowly and not as far on grass", () => {
    const onGrass = { ...flat, isOnGrass: true };
    expect(speedOf(rideFor(12, STANDING, ahead, onGrass))).toBeLessThan(speedOf(rideFor(12, STANDING, ahead)) - 0.5);
    expect(speedOf(rideFor(12, STANDING, ahead, onGrass))).toBeGreaterThan(3);
    expect(speedOf(rideFor(6, { x: 0, z: -5, kick: 0 }, { heading: 0, push: 0 }, onGrass))).toBe(0);
  });

  it("brakes within a few meters and never rolls backward from braking", () => {
    const stopped = rideFor(3, { x: 0, z: -6, kick: 0 }, { heading: 0, push: -1 });
    expect(speedOf(stopped)).toBe(0);
  });

  it("does about half on grass of what it does on paving", () => {
    const onGrass = { ...flat, isOnGrass: true };
    const [grass, paving] = [speedOf(rideFor(12, STANDING, ahead, onGrass)), speedOf(rideFor(12, STANDING, ahead))];
    expect(grass / paving).toBeGreaterThan(0.35);
    expect(grass / paving).toBeLessThan(0.55);
  });

  it("is slowed quickly by grass at full speed, but not thrown to a stop", () => {
    const onGrass = { ...flat, isOnGrass: true };
    const fast = { x: 0, z: -13, kick: 0 };
    expect(speedOf(rideFor(1, fast, { heading: 0, push: 0 }, onGrass))).toBeLessThan(8);
    expect((13 - speedOf(rideOn(fast, { heading: 0, push: 0 }, onGrass))) / flat.seconds).toBeLessThan(12);
  });

  it("gains speed downhill without a kick and loses it uphill", () => {
    const rolling = { x: 0, z: -4, kick: 0 };
    const coast = { heading: 0, push: 0 };
    expect(speedOf(rideFor(3, rolling, coast, { ...flat, rise: -0.1 }))).toBeGreaterThan(5);
    expect(speedOf(rideFor(3, rolling, coast, { ...flat, rise: 0.1 }))).toBeLessThan(2);
  });

  it("turns only as sharply as the wheels hold", () => {
    const before = { x: 0, z: -8, kick: 0 };
    const after = rideOn(before, { heading: Math.PI / 2, push: 0 }, flat);
    expect(Math.hypot(after.x - before.x, after.z - before.z) / flat.seconds).toBeLessThanOrEqual(BOARD.grip + BOARD.rolling + BOARD.air * 64 + 0.01);
    const turned = rideFor(3, before, { heading: Math.PI / 2, push: 0 });
    expect(turned.x).toBeLessThan(-3);
    expect(Math.abs(turned.z)).toBeLessThan(0.5);
  });

  it("keeps its way through the air", () => {
    const before = { x: 1, z: -6, kick: 0 };
    const after = rideFor(0.5, before, { heading: 2, push: 1 }, { ...flat, isGrounded: false });
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.z).toBeCloseTo(before.z, 0);
  });

  it("stays below the fastest speed on any hill", () => {
    fc.assert(fc.property(fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -4, max: 4, noNaN: true }), (rise, push, heading) => {
      const { x, z } = rideFor(20, { ...NORTH, kick: 0 }, { heading, push }, { ...flat, rise, seconds: 1 / 30 });
      return Number.isFinite(x + z) && Math.hypot(x, z) <= BOARD.fastest + 1e-6;
    }), { numRuns: 60 });
  });
});
