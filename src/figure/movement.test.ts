import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createMovement, wheelsOf } from "./movement";
import type { GroundUnder } from "./movement";

const TICK = 1 / 60;
const KERB = 0.15;

function gapsWhileRiding(ground: GroundUnder, { speed, turning, seconds }: Readonly<{ speed: number; turning: number; seconds: number }>): readonly (readonly number[])[] {
  const move = createMovement(ground);
  let [x, z, heading] = [0, 0, 0];
  return Array.from({ length: Math.round(seconds / TICK) }, () => {
    heading += turning * TICK;
    const velocity = { x: -Math.sin(heading) * speed, y: 0, z: -Math.cos(heading) * speed };
    [x, z] = [x + velocity.x * TICK, z + velocity.z * TICK];
    const spot = { x, y: ground(x, z, 0), z };
    const stance = move({ motion: { way: "board", hasBoard: true, velocity, thrust: { x: 0, y: 0, z: 0 }, isGrounded: true, landedAt: 0, kick: 0 }, spot, heading, seconds: TICK });
    return wheelsOf(stance).map((wheel) => wheel.y - ground(wheel.x, wheel.z, 0));
  }).slice(Math.round(1 / TICK));
}

describe("the board on the ground", () => {
  const share = (most: number) => fc.double({ min: -most, max: most, noNaN: true });

  it("never has a wheel in the ground, however it slopes and however hard one turns", () => {
    fc.assert(fc.property(share(0.25), share(0.25), share(0.12), fc.double({ min: 2, max: 13, noNaN: true }), share(1.5), (eastward, southward, bump, speed, turning) => {
      const gaps = gapsWhileRiding((x, z) => x * eastward + z * southward + bump * Math.sin(z * 0.9 + x * 0.4), { speed, turning, seconds: 3 });
      expect(Math.min(...gaps.flat())).toBeGreaterThan(-0.003);
    }), { numRuns: 60 });
  });

  it("has all four wheels on an even slope, also in a turn", () => {
    fc.assert(fc.property(share(0.2), share(0.2), share(0.6), (eastward, southward, turning) => {
      const gaps = gapsWhileRiding((x, z) => x * eastward + z * southward, { speed: 6, turning, seconds: 3 });
      expect(Math.max(...gaps.flat())).toBeLessThan(0.02);
    }), { numRuns: 60 });
  });

  it("stays above a kerb it rolls over", () => {
    const gaps = gapsWhileRiding((_, z) => (z < -12 ? KERB : 0), { speed: 6, turning: 0, seconds: 3 });
    expect(Math.min(...gaps.flat())).toBeGreaterThan(-0.003);
  });
});
