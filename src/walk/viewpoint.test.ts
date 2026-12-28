import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { BOOM } from "./boom";
import { createTravel } from "./travel";
import type { Motion } from "./travel";
import { createViewpoint } from "./viewpoint";

const world = { isBlocked: () => false, surfaceAt: () => 3 };
const still = { forward: 0, right: 0, up: 0, isRunning: false, seconds: 0.1 };

const MANY_TICKS = 40;
const LEAVES_LET_SEE = 0.3;

function awayBehind(way: Motion["way"]): number {
  const travel = createTravel(world);
  const amongLeaves = { ...travel, motion: () => ({ ...travel.motion(), way }), clearShare: (...[, , sees]: Parameters<typeof travel.clearShare>) => (sees?.leaves === true ? LEAVES_LET_SEE : 1) };
  const viewpoint = createViewpoint(new PerspectiveCamera(), { travel: amongLeaves, controls: { gaze: () => ({ heading: 0, pitch: 0 }), face: () => undefined, steer: () => ({ ...still, heading: 0, pitch: 0 }) } });
  viewpoint.stepBack(true);
  for (let tick = 0; tick < MANY_TICKS; tick++) viewpoint.walk(still.seconds);
  return viewpoint.away();
}

function stand() {
  let gaze = { heading: 0, pitch: 0 };
  const camera = new PerspectiveCamera();
  const viewpoint = createViewpoint(camera, { travel: createTravel(world), controls: { gaze: () => gaze, face: (next) => { gaze = next; }, steer: () => ({ ...still, ...gaze }) } });
  return { camera, viewpoint };
}

describe("the eyes of the one who walks", () => {
  it("are at eye height over the ground, turned as the pose says", () => {
    const { camera, viewpoint } = stand();
    viewpoint.goTo({ x: 10, z: 20, heading: 1, pitch: 0.2 });
    viewpoint.walk(0.1);
    expect(camera.position.toArray()).toEqual([10, 4.7, 20]);
    expect([camera.rotation.x, camera.rotation.y]).toEqual([0.2, 1]);
    expect(viewpoint.pose()).toEqual({ x: 10, z: 20, heading: 1, pitch: 0.2 });
  });

  it("stay where a photo was taken until they are given back", () => {
    const { camera, viewpoint } = stand();
    viewpoint.standAt({ eye: [1, 2, 3], compass: 90, pitch: 0, fov: 40, size: [1, 1] });
    viewpoint.walk(0.1);
    expect(camera.position.toArray()).toEqual([1, 2, 3]);
    expect(camera.fov).toBe(40);
    viewpoint.standAt(undefined);
    viewpoint.walk(0.1);
    expect(camera.position.y).toBeCloseTo(4.7);
  });
});

describe("the camera among trees", () => {
  it("stays out of the leaves behind a hawk", () => {
    expect(awayBehind("hawk")).toBeCloseTo(BOOM.behind * LEAVES_LET_SEE, 1);
  });

  it("is not pushed about by leaves behind someone on foot", () => {
    expect(awayBehind("foot")).toBeCloseTo(BOOM.behind, 1);
  });
});
