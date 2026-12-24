import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { clampPitch, stepFlyer } from "./flyer";

const still = { forward: 0, right: 0, up: 0, heading: 0, pitch: 0, isRunning: false, seconds: 1 };
const flat = () => 0;
const speed = () => fc.double({ min: -1, max: 1, noNaN: true });

describe("flying", () => {
  it("rises, hangs in the air, and stands again after coming down", () => {
    const risen = stepFlyer({ x: 0, y: 0, z: 0 }, { ...still, up: 1 }, flat);
    expect(risen.position.y).toBeGreaterThan(3);
    expect(risen.isFlying).toBe(true);
    expect(stepFlyer(risen.position, still, flat)).toEqual({ position: risen.position, isFlying: true });
    expect(stepFlyer(risen.position, { ...still, up: -1, seconds: 60 }, flat)).toEqual({ position: { x: 0, y: 0, z: 0 }, isFlying: false });
  });

  it("goes where the eyes point", () => {
    const { position } = stepFlyer({ x: 0, y: 50, z: 0 }, { ...still, forward: 1, pitch: Math.PI / 2 }, flat);
    expect(position.y).toBeGreaterThan(55);
    expect(Math.hypot(position.x, position.z)).toBeCloseTo(0, 6);
    expect(stepFlyer({ x: 0, y: 50, z: 0 }, { ...still, forward: 1 }, flat).position.z).toBeLessThan(-5);
  });

  it("never sinks below the ground", async () => {
    await fc.assert(fc.property(speed(), speed(), speed(), fc.double({ min: -1.57, max: 1.57, noNaN: true }), (forward, right, up, pitch) => {
      const hill = (x: number, z: number): number => Math.sin(x / 9) * 4 + z / 20;
      const { position } = stepFlyer({ x: 0, y: 3, z: 0 }, { ...still, forward, right, up, pitch }, hill);
      return position.y >= hill(position.x, position.z);
    }));
  });

  it("lets the eyes go straight up and straight down, but not over the top", () => {
    expect(clampPitch(1.5)).toBe(1.5);
    expect(clampPitch(-1.5)).toBe(-1.5);
    expect(clampPitch(9)).toBeCloseTo(Math.PI / 2, 2);
  });
});
