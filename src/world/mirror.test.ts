import { Mesh, Object3D, PerspectiveCamera, Scene } from "three";
import type { WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { mirrorOnlyWhenSeen } from "./mirror";

function pond() {
  const card = { samples: true as boolean | null, isReady: true, ANY_SAMPLES_PASSED: 1, QUERY_RESULT_AVAILABLE: 2, QUERY_RESULT: 3, createQuery: () => ({}), beginQuery: () => undefined, endQuery: () => undefined, getQueryParameter: (_: unknown, asked: number) => (card.samples === null ? null : asked === 2 ? card.isReady : card.samples) };
  const renderer = { getContext: () => card } as unknown as WebGLRenderer;
  const grass = new Object3D();
  const mirrored: boolean[] = [];
  const water = new Mesh();
  water.onBeforeRender = () => { mirrored.push(grass.visible); };
  mirrorOnlyWhenSeen(water, () => [grass]);
  const draw = (camera: PerspectiveCamera): void => {
    const picture = [renderer, new Scene(), camera, water.geometry, water.material, null] as unknown as Parameters<typeof water.onBeforeRender>;
    water.onBeforeRender(...picture);
    water.onAfterRender(...picture);
  };
  return { card, grass, mirrored, draw };
}

describe("the mirror of the water", () => {
  it("is drawn for a new camera, and left alone once no water was seen", () => {
    const { card, mirrored, draw } = pond();
    const camera = new PerspectiveCamera();
    draw(camera);
    card.samples = false;
    draw(camera);
    draw(camera);
    expect(mirrored).toHaveLength(1);
    draw(new PerspectiveCamera());
    expect(mirrored).toHaveLength(2);
  });

  it("comes back when water is seen again, also after the graphics process was reset", () => {
    const { card, mirrored, draw } = pond();
    const camera = new PerspectiveCamera();
    card.samples = false;
    draw(camera);
    draw(camera);
    card.samples = true;
    draw(camera);
    expect(mirrored).toHaveLength(2);
    card.samples = null;
    draw(camera);
    expect(mirrored).toHaveLength(3);
  });

  it.each([
    ["is put somewhere else", (camera: PerspectiveCamera) => camera.position.set(0, 0, 40)],
    ["is turned round at once", (camera: PerspectiveCamera) => camera.rotation.set(0, 1.5, 0)],
  ])("does not wait for the answer when the camera %s", (_, jump) => {
    const { card, mirrored, draw } = pond();
    const camera = new PerspectiveCamera();
    card.samples = false;
    draw(camera);
    draw(camera);
    expect(mirrored).toHaveLength(1);
    jump(camera);
    camera.updateMatrixWorld();
    draw(camera);
    expect(mirrored).toHaveLength(2);
    draw(camera);
    expect(mirrored).toHaveLength(2);
  });

  it("does not believe an answer about the place before the jump", () => {
    const { card, mirrored, draw } = pond();
    const camera = new PerspectiveCamera();
    card.isReady = false;
    card.samples = false;
    draw(camera);
    camera.position.set(0, 0, 40);
    camera.updateMatrixWorld();
    draw(camera);
    card.isReady = true;
    draw(camera);
    expect(mirrored).toHaveLength(3);
    draw(camera);
    expect(mirrored).toHaveLength(3);
  });

  it("stays away while one walks and looks round without seeing water", () => {
    const { card, mirrored, draw } = pond();
    const camera = new PerspectiveCamera();
    card.samples = false;
    draw(camera);
    for (let step = 1; step < 20; step++) {
      camera.position.x = step * 0.1;
      camera.rotation.y = step * 0.05;
      camera.updateMatrixWorld();
      draw(camera);
    }
    expect(mirrored).toHaveLength(1);
  });

  it("leaves out what nobody would find in it, only while it is drawn", () => {
    const { grass, mirrored, draw } = pond();
    draw(new PerspectiveCamera());
    expect(mirrored).toEqual([false]);
    expect(grass.visible).toBe(true);
  });
});
