import { describe, expect, it } from "vitest";
import type { BodyInput, CampusBody, Spot } from "../physics/campusBody";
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
  };
}

describe("travelling over the campus", () => {
  it("walks the plain way until the body has arrived", () => {
    const travel = createTravel(world);
    expect(travel.step({ ...input, forward: 1 }).z).toBeLessThan(0);
    expect(travel.footing()).toBeUndefined();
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

  it("flies when the key is held on", () => {
    const travel = createTravel(world);
    travel.embody(fakeBody());
    for (let press = 0; press < 8; press++) travel.step({ ...input, up: 1 });
    expect(travel.spot().y).toBeGreaterThan(2);
    expect(travel.footing()).toBeUndefined();
  });

  it("stands on what lies below after flying down", () => {
    const travel = createTravel(world);
    travel.embody(fakeBody());
    for (let press = 0; press < 8; press++) travel.step({ ...input, up: 1 });
    for (let press = 0; press < 30; press++) travel.step({ ...input, up: -1 });
    expect(travel.spot().y).toBe(2);
    expect(travel.footing()?.isGrounded).toBe(true);
  });

  it("arrives standing on the ground when sent somewhere in flight", () => {
    const travel = createTravel(world);
    travel.embody(fakeBody());
    for (let press = 0; press < 8; press++) travel.step({ ...input, up: 1 });
    travel.goTo({ x: 5, z: 6 });
    expect(travel.spot()).toEqual({ x: 5, y: 2, z: 6 });
    expect(travel.footing()).toBeDefined();
  });
});
