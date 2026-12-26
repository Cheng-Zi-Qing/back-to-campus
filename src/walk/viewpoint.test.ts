import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createTravel } from "./travel";
import { createViewpoint } from "./viewpoint";

const world = { isBlocked: () => false, surfaceAt: () => 3 };
const still = { forward: 0, right: 0, up: 0, isRunning: false, seconds: 0.1 };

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
