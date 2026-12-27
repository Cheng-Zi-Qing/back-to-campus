import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { HOVERING, thrustOn } from "./hawk";
import type { Velocity } from "./hawk";
import { HAWK } from "./limits";

const still = { forward: 0, right: 0, up: 0, heading: 0, pitch: 0, isRunning: false, seconds: 1 / 60 };
const flyFor = (seconds: number, from: Velocity, input: typeof still): Velocity => Array.from({ length: Math.round(seconds / input.seconds) }).reduce<Velocity>((velocity) => thrustOn(velocity, input).velocity, from);
const speedOf = ({ x, y, z }: Velocity): number => Math.hypot(x, y, z);

describe("flying as a hawk", () => {
  it("has weight: it takes a while to come to speed and to stop", () => {
    const ahead = { ...still, forward: 1 };
    expect(speedOf(flyFor(0.1, HOVERING, ahead))).toBeLessThan(2);
    expect(speedOf(flyFor(4, HOVERING, ahead))).toBeCloseTo(HAWK.speed, 0);
    const braking = flyFor(0.2, { x: 0, y: 0, z: -9 }, still);
    expect(speedOf(braking)).toBeGreaterThan(3);
    expect(speedOf(flyFor(4, { x: 0, y: 0, z: -9 }, still))).toBeLessThan(0.05);
  });

  it("flies faster with the fast key, as fast as before", () => {
    expect(speedOf(flyFor(12, HOVERING, { ...still, forward: 1, isRunning: true }))).toBeCloseTo(45, 0);
  });

  it("goes where the eyes point", () => {
    const { x, y, z } = flyFor(3, HOVERING, { ...still, forward: 1, pitch: Math.PI / 4 });
    expect(y).toBeGreaterThan(4);
    expect(z).toBeLessThan(-4);
    expect(x).toBeCloseTo(0, 5);
  });

  it("carries its own weight while hovering and gives more to climb than to sink", () => {
    const hover = thrustOn(HOVERING, still).thrust;
    expect(hover.y).toBeCloseTo(9.81, 5);
    expect(thrustOn(HOVERING, { ...still, up: 1 }).thrust.y).toBeGreaterThan(hover.y);
    expect(thrustOn(HOVERING, { ...still, up: -1 }).thrust.y).toBeLessThan(hover.y);
  });

  it("goes on pushing against the air while it flies on at one speed", () => {
    const steady = { ...still, forward: 1 };
    const { thrust } = thrustOn(flyFor(6, HOVERING, steady), steady);
    expect(thrust.z).toBeLessThan(-2);
    expect(thrust.y).toBeCloseTo(9.81, 1);
  });

  it("never pushes harder than the wings can, whatever is asked", () => {
    const share = fc.double({ min: -1, max: 1, noNaN: true });
    fc.assert(fc.property(share, share, share, share, fc.boolean(), (forward, right, up, pitch, isRunning) => {
      const { velocity } = thrustOn(HOVERING, { ...still, forward, right, up, pitch, isRunning });
      return speedOf(velocity) / still.seconds <= HAWK.boost + 1e-6;
    }));
  });
});
