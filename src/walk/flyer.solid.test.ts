import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stepFlyerOutside } from "./flyer";

const input = { forward: 0, right: 0, up: 0, heading: 0, pitch: 0, isRunning: false, seconds: 0.05 };
const world = { groundAt: () => 0, topAt: (x: number, z: number) => (Math.abs(x) < 10 && Math.abs(z) < 10 ? 12 : Number.NEGATIVE_INFINITY) };
type Spot = Parameters<typeof stepFlyerOutside>[0];
const fly = (from: Spot, held: Partial<typeof input>, steps = 200): Spot => Array.from({ length: steps }).reduce<Spot>((spot) => stepFlyerOutside(spot, { ...input, ...held }, world).position, from);
const isInside = ({ x, y, z }: Spot): boolean => y < 12 && Math.abs(x) < 10 && Math.abs(z) < 10;

describe("flying among buildings", () => {
  it("is stopped by a wall and slides along it", () => {
    expect(fly({ x: 0, y: 5, z: 30 }, { forward: 1 }).z).toBeGreaterThanOrEqual(10);
    const along = fly({ x: 0, y: 5, z: 12 }, { forward: 1, heading: 0.8 }, 30);
    expect(isInside(along)).toBe(false);
    expect(along.x).toBeLessThan(-5);
  });

  it("comes to rest over the roof, still in the air", () => {
    const over = fly({ x: 0, y: 40, z: 0 }, { up: -1 });
    expect(over.y).toBe(12);
    expect(stepFlyerOutside(over, { ...input, up: -1 }, world).isFlying).toBe(true);
  });

  it("lets out who is already inside", () => {
    expect(fly({ x: 0, y: 5, z: 0 }, { forward: 1 }).z).toBeLessThan(-10);
  });

  it("is not let in through the wall it leans against", () => {
    expect(isInside(fly({ x: 0, y: 5, z: 10.2 }, { forward: 1 }))).toBe(false);
  });

  it("never enters, whatever is held", () => {
    const share = fc.double({ min: -1, max: 1, noNaN: true });
    fc.assert(fc.property(fc.array(fc.record({ forward: share, right: share, up: share, heading: fc.double({ min: -3, max: 3, noNaN: true }), pitch: share, isRunning: fc.boolean() }), { maxLength: 60 }), (steps) => {
      let spot: Spot = { x: 0, y: 6, z: 14 };
      return steps.every((held) => {
        spot = stepFlyerOutside(spot, { ...input, ...held }, world).position;
        return !isInside(spot);
      });
    }));
  });
});
