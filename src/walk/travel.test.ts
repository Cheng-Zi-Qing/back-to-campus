import { describe, expect, it } from "vitest";
import type { BodyInput, CampusBody, Spot } from "../physics/campusBody";
import { createCampusBody } from "../physics/campusBody";
import { RESTING } from "../motion/motion";
import { createTravel } from "./travel";

const world = { surfaceAt: () => 0, isBlocked: () => false };
const input = { forward: 0, right: 0, up: 0, heading: 0, pitch: 0, isRunning: false, seconds: 0.1 };

function fakeBody(): CampusBody & Readonly<{ asked: BodyInput[] }> {
  const asked: BodyInput[] = [];
  let spot: Spot = { x: 0, y: 0, z: 0 };
  return {
    asked,
    place: (next) => (spot = next),
    step: (next) => { asked.push(next); return spot; },
    footing: () => ({ speed: 0, isGrounded: true, landedAt: 0, depth: 0 }),
    surfaceBelow: () => 2,
    surfaceUnder: () => 2,
    movement: () => RESTING,
  };
}

const TICK = 1 / 60;
async function onOpenGround(): Promise<ReturnType<typeof createTravel>> {
  const travel = createTravel(world);
  travel.embody(await createCampusBody({ terrain: { area: { west: -64, east: 64, north: -64, south: 64 }, heightAt: () => 0 }, solids: [], waterLevel: -100 }));
  for (let tick = 0; tick < 30; tick++) travel.step({ ...input, seconds: TICK });
  return travel;
}

describe("travelling over the campus", () => {
  it("walks the plain way until the body has arrived", () => {
    const travel = createTravel(world);
    expect(travel.step({ ...input, forward: 1 }).z).toBeLessThan(0);
    expect(travel.footing()).toBeUndefined();
  });

  it("becomes a hawk as soon as the body arrives when asked before, and not when asked twice", () => {
    for (const presses of [1, 2]) {
      const travel = createTravel(world);
      const body = fakeBody();
      for (let press = 0; press < presses; press++) travel.step({ ...input, transforms: true });
      travel.step(input);
      travel.embody(body);
      travel.step(input);
      travel.step(input);
      expect(body.asked.map(({ transforms }) => transforms ?? false)).toEqual([presses === 1, false]);
    }
  });

  it("feels the grass whenever it is there, also while rolling on without a key", () => {
    const travel = createTravel(world);
    const body = fakeBody();
    travel.feelGrass(() => true);
    travel.embody(body);
    travel.step({ ...input, isRunning: true });
    travel.step(input);
    expect(body.asked.map(({ isOnGrass }) => isOnGrass)).toEqual([true, true]);
  });

  it("jumps once on a short press", () => {
    const travel = createTravel(world);
    const body = fakeBody();
    travel.embody(body);
    travel.step({ ...input, up: 1 });
    travel.step({ ...input, up: 1 });
    travel.step(input);
    expect(body.asked.map(({ isJumping }) => isJumping)).toEqual([true, false, false]);
  });

  it("never becomes a flight while the jump key is held", async () => {
    const travel = await onOpenGround();
    for (let tick = 0; tick < 200; tick++) {
      travel.step({ ...input, up: 1, seconds: TICK });
      expect(travel.motion().way).not.toBe("hawk");
    }
  });

  it("flies when asked to, and rises while the key is held on", async () => {
    const travel = await onOpenGround();
    travel.step({ ...input, transforms: true });
    for (let press = 0; press < 8; press++) travel.step({ ...input, up: 1 });
    expect(travel.motion().way).toBe("hawk");
    expect(travel.spot().y).toBeGreaterThan(2);
    expect(travel.footing()?.isGrounded).toBe(false);
  });

  it("stands on what lies below after flying down", async () => {
    const travel = await onOpenGround();
    travel.step({ ...input, transforms: true });
    for (let press = 0; press < 8; press++) travel.step({ ...input, up: 1 });
    for (let press = 0; press < 40; press++) travel.step({ ...input, up: -1 });
    expect(travel.spot().y).toBeCloseTo(0, 1);
    expect(travel.motion().way).toBe("foot");
    expect(travel.footing()?.isGrounded).toBe(true);
  });

  it("falls as a person when asked in the air, and lands", async () => {
    const travel = await onOpenGround();
    travel.step({ ...input, transforms: true });
    for (let press = 0; press < 20; press++) travel.step({ ...input, up: 1 });
    travel.step({ ...input, transforms: true });
    expect(travel.motion().way).toBe("air");
    for (let step = 0; step < 60; step++) travel.step(input);
    expect(travel.motion().way).toBe("foot");
  });

  it("arrives standing on the ground when sent somewhere in flight", async () => {
    const travel = await onOpenGround();
    travel.step({ ...input, transforms: true });
    for (let press = 0; press < 8; press++) travel.step({ ...input, up: 1 });
    travel.goTo({ x: 5, z: 6 });
    expect(travel.spot().x).toBe(5);
    expect(travel.spot().y).toBeCloseTo(0, 1);
    expect(travel.motion().way).toBe("foot");
  });
});
