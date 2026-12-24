import { describe, expect, it } from "vitest";
import { stepWalker } from "./walker";
import type { WalkWorld } from "./walker";

const open: WalkWorld = { surfaceAt: () => 0, isBlocked: () => false };
const start = { x: 0, y: 0, z: 0 };

describe("stepWalker", () => {
  it("walks north when heading is zero", () => {
    const next = stepWalker(start, { forward: 1, right: 0, heading: 0, isRunning: false, seconds: 1 }, open);
    expect(next.z).toBeLessThan(-1);
    expect(next.x).toBeCloseTo(0);
  });

  it("slides along a wall instead of passing through it", () => {
    const walled: WalkWorld = { ...open, isBlocked: (x) => x > 0.5 };
    const next = stepWalker(start, { forward: 1, right: 1, heading: 0, isRunning: false, seconds: 1 }, walled);
    expect(next.x).toBe(0);
    expect(next.z).toBeLessThan(0);
  });

  it("can walk out when it starts inside a wall", () => {
    const inside: WalkWorld = { ...open, isBlocked: (_, z) => z > -10 };
    const next = stepWalker(start, { forward: 1, right: 0, heading: 0, isRunning: false, seconds: 1 }, inside);
    expect(next.z).toBeLessThan(-1);
  });

  it("follows the ground height", () => {
    const hill: WalkWorld = { ...open, surfaceAt: (_, z) => -z * 0.1 };
    const next = stepWalker(start, { forward: 1, right: 0, heading: 0, isRunning: false, seconds: 5 }, hill);
    expect(next.y).toBeCloseTo(-next.z * 0.1);
  });
});
