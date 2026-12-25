import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { duskAt, evened, openAt, poseAt, shadedFor } from "./filmPath.mjs";

const KEYS = [
  { at: 0, x: -79, z: 24, up: 1.7, heading: -1.2, pitch: 0.2 },
  { at: 6, x: -50, z: 10, up: 2, heading: -1.3, pitch: 0.3 },
  { at: 12, x: -46, z: 8, up: 4, heading: 1.5, pitch: 0.4 },
];

describe("the way of the camera", () => {
  it("passes through every key", () => {
    for (const { at, ...pose } of KEYS) for (const [name, value] of Object.entries(pose)) expect(poseAt(KEYS, at)[name]).toBeCloseTo(value, 9);
  });

  it("starts and ends at rest", () => {
    expect(Math.abs(poseAt(KEYS, 0.01).x - KEYS[0].x)).toBeLessThan(0.001);
    expect(Math.abs(poseAt(KEYS, 11.99).heading - KEYS[2].heading)).toBeLessThan(0.001);
    expect(poseAt(KEYS, 20)).toEqual(poseAt(KEYS, 12));
  });

  it("stands still between two equal keys and never swings past a turning point", () => {
    const held = [{ ...KEYS[0] }, { ...KEYS[1], at: 4 }, { ...KEYS[1], at: 6 }, { ...KEYS[2] }];
    for (const at of [4.3, 5, 5.7]) expect(poseAt(held, at).x).toBeCloseTo(KEYS[1].x, 9);
    for (let at = 0; at < 12; at += 0.1) expect(poseAt(KEYS, at).heading).toBeGreaterThanOrEqual(-1.3 - 1e-9);
  });

  it("never jerks", () => {
    const step = 1 / 60;
    fc.assert(fc.property(fc.double({ min: step, max: 12 - step, noNaN: true }), (at) => {
      const [before, now, after] = [at - step, at, at + step].map((second) => poseAt(KEYS, second));
      expect(Math.abs(after.heading - 2 * now.heading + before.heading)).toBeLessThan(0.002);
      expect(Math.abs(after.x - 2 * now.x + before.x)).toBeLessThan(0.02);
    }));
  });
});

describe("the ground under the camera", () => {
  it("is evened out, so that steps do not shake the picture", () => {
    const steps = Array.from({ length: 200 }, (_, index) => (index < 100 ? 0 : 1));
    const even = evened(steps, 30);
    const jumps = even.slice(1).map((height, index) => Math.abs(height - even[index]));
    expect(Math.max(...jumps)).toBeLessThan(0.03);
    expect([even[0], even.at(-1)]).toEqual([0, 1]);
  });
});

describe("nightfall", () => {
  it("goes from day to dusk once, without a visible edge", () => {
    expect([0, 3, 5, 7, 9].map((at) => duskAt([3, 7], at))).toEqual([0, 0, 0.5, 1, 1]);
  });
});

describe("the spot with sharp shadows", () => {
  it("stays put while the camera is near, so that shadows do not shimmer", () => {
    expect(shadedFor({ x: 0, z: 0 }, { x: 30, z: 10 })).toEqual({ x: 0, z: 0 });
  });

  it("follows without a jump once the camera flies away", () => {
    const far = shadedFor({ x: 0, z: 0 }, { x: 400, z: 300 });
    expect(Math.hypot(400 - far.x, 300 - far.z)).toBeCloseTo(50, 6);
  });
});

describe("closing the eyes at the end", () => {
  it("shuts faster and faster and is fully shut at the cut", () => {
    const [before, start, half, shut] = [5, 10, 10.15, 10.3].map((at) => openAt([10, 10.3], at));
    expect([before, start, shut]).toEqual([1, 1, 0]);
    expect(half).toBeGreaterThan(0.5);
  });

  it("stays open in a film without a blink", () => {
    expect(openAt(undefined, 99)).toBe(1);
  });
});
