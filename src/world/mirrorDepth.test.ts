import { Mesh, Object3D, PerspectiveCamera, Scene, Vector4 } from "three";
import type { Camera, WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { clipAtWater, clipMirrorAtWater } from "./mirrorDepth";

const WATER_LEVEL = 12;

function mirrored(pitch = 0.1): PerspectiveCamera {
  const camera = Object.assign(new PerspectiveCamera(58, 16 / 9, 0.3, 6000), { _reversedDepth: true });
  camera.position.set(5, WATER_LEVEL - 3, 40);
  camera.rotation.set(pitch, 0.2, 0, "YXZ");
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}

const drawnAt = (camera: Camera, [x, y, z]: readonly [number, number, number]) => {
  const { z: depth, w } = new Vector4(x, y, z, 1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  return { isDrawn: depth <= w && depth >= 0, share: depth / w };
};

describe("the mirror of the water in a reversed depth buffer", () => {
  it.each([-0.2, 0, 0.1, 0.5])("shows what stands above the water, near and far, looking up by %s", (pitch) => {
    const camera = mirrored(pitch);
    clipAtWater(camera, WATER_LEVEL);
    for (const spot of [[0, WATER_LEVEL + 0.1, 10], [-8, WATER_LEVEL + 9, -30], [-300, WATER_LEVEL + 40, -1500]] as const) expect(drawnAt(camera, spot).isDrawn).toBe(true);
  });

  it("leaves out what lies under the water", () => {
    const camera = mirrored();
    clipAtWater(camera, WATER_LEVEL);
    for (const spot of [[0, WATER_LEVEL - 0.1, 10], [-20, WATER_LEVEL - 2, -80]] as const) expect(drawnAt(camera, spot).isDrawn).toBe(false);
  });

  it("puts the nearer thing before the farther one", () => {
    const camera = mirrored();
    clipAtWater(camera, WATER_LEVEL);
    const eye = camera.position;
    const alongOneLook = [10, 30, 200].map((meters) => drawnAt(camera, [eye.x - 0.2 * meters, eye.y + 0.35 * meters, eye.z - meters]).share);
    expect(alongOneLook.toSorted((one, other) => other - one)).toEqual(alongOneLook);
  });
});

describe("drawing the mirror", () => {
  function pond(reversedDepthBuffer: boolean) {
    const scene = new Scene();
    const seen: number[] = [];
    const camera = mirrored();
    const water = new Mesh();
    const untouched = [...camera.projectionMatrix.elements];
    water.onBeforeRender = (renderer, drawn) => {
      drawn.onBeforeRender(renderer, scene, camera, water.geometry, water.material as never, new Object3D() as never);
      seen.push(camera.projectionMatrix.elements.filter((value, index) => value !== untouched[index]).length);
    };
    clipMirrorAtWater(water, WATER_LEVEL);
    const hook = scene.onBeforeRender;
    water.onBeforeRender({ capabilities: { reversedDepthBuffer } } as unknown as WebGLRenderer, scene, camera, water.geometry, water.material as never, new Object3D() as never);
    return { seen, isRestored: scene.onBeforeRender === hook };
  }

  it("clips at the water and leaves the scene as it was", () => {
    const { seen, isRestored } = pond(true);
    expect(seen[0]).toBeGreaterThan(0);
    expect(isRestored).toBe(true);
  });

  it("is left to three.js when the depth buffer is an ordinary one", () => {
    expect(pond(false).seen).toEqual([0]);
  });
});
