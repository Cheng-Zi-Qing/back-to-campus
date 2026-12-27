import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSoaring, effortOf, wingsOf, tuckIn, WING_REACH } from "./soar";

const GRAVITY = 9.81;
const hover = { velocity: { x: 0, y: 0, z: 0 }, thrust: { x: 0, y: GRAVITY, z: 0 } };
const glide = { velocity: { x: 0, y: 0, z: -20 }, thrust: { x: 0, y: GRAVITY, z: -6 } };
const settled = (motion: typeof hover) => {
  const soar = createSoaring();
  return Array.from({ length: 240 }, () => soar({ ...motion, heading: 0, seconds: 1 / 60 }));
};

describe("the flight of the hawk", () => {
  it("beats its wings hard to stand in the air and holds them still in a fast level glide", () => {
    expect(effortOf(hover)).toBeGreaterThan(0.9);
    expect(effortOf(glide)).toBeLessThan(0.1);
    const liftedBy = (motion: typeof hover): number => {
      const raised = settled(motion).slice(-90).map(({ wings }) => wings.shoulder);
      return Math.max(...raised) - Math.min(...raised);
    };
    expect(liftedBy(hover)).toBeGreaterThan(0.9);
    expect(liftedBy(glide)).toBeLessThan(0.15);
  });

  it("works harder to climb than to fly level at the same speed", () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 40, noNaN: true }), fc.double({ min: 0, max: 9, noNaN: true }), (level, climb) =>
      effortOf({ velocity: { x: 0, y: climb, z: -level }, thrust: hover.thrust }) >= effortOf({ velocity: { x: 0, y: 0, z: -level }, thrust: hover.thrust })));
  });

  it("presses the air down only while the wings go down", () => {
    const soar = createSoaring();
    const beats = Array.from({ length: 240 }, () => soar({ ...hover, heading: 0, seconds: 1 / 60 })).slice(60);
    beats.slice(1).forEach(({ wings, press }, index) => {
      if (wings.shoulder > (beats[index]?.wings.shoulder ?? 0) + 0.02) expect(press).toBeLessThan(0.35);
    });
    expect(Math.max(...beats.map(({ press }) => press))).toBeGreaterThan(0.9);
  });

  it("lifts the outer wing after the inner one, as a wing bends", () => {
    const highest = (part: "shoulder" | "wrist"): number => {
      const lifts = Array.from({ length: 100 }, (_, index) => wingsOf({ beat: index / 100, effort: 1, speed: 0 })[part]);
      return lifts.indexOf(Math.max(...lifts));
    };
    expect((highest("wrist") - highest("shoulder") + 100) % 100).toBeGreaterThan(5);
    expect((highest("wrist") - highest("shoulder") + 100) % 100).toBeLessThan(40);
  });

  it("stands up in the air when hovering, lies flat when fast, and noses down in a dive", () => {
    const pitch = (motion: typeof hover): number => settled(motion).at(-1)?.pitch ?? 0;
    expect(pitch(hover)).toBeGreaterThan(0.5);
    expect(Math.abs(pitch(glide))).toBeLessThan(0.1);
    expect(pitch({ ...glide, velocity: { x: 0, y: -15, z: -15 } })).toBeLessThan(-0.6);
  });

  it("banks toward the side it is pushed to", () => {
    expect(settled({ ...glide, thrust: { x: 6, y: GRAVITY, z: 0 } }).at(-1)?.bank).toBeLessThan(-0.4);
    expect(settled({ ...glide, thrust: { x: -6, y: GRAVITY, z: 0 } }).at(-1)?.bank).toBeGreaterThan(0.4);
  });

  it("folds the wings where there is no room for them, and spreads them in the open", () => {
    expect(tuckIn(WING_REACH.spread + 0.2)).toBe(0);
    expect(tuckIn(WING_REACH.folded)).toBe(1);
    const shares = Array.from({ length: 20 }, (_, step) => tuckIn(step * 0.1));
    for (const [index, share] of shares.entries()) expect(share).toBeLessThanOrEqual(shares[index - 1] ?? 1);
  });
});
