import { Mesh, Object3D, PerspectiveCamera, Scene } from "three";
import type { WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { mirrorOnlyWhenSeen } from "./mirror";

function pond() {
  const card = { samples: true as boolean | null, ANY_SAMPLES_PASSED: 1, QUERY_RESULT_AVAILABLE: 2, QUERY_RESULT: 3, createQuery: () => ({}), beginQuery: () => undefined, endQuery: () => undefined, getQueryParameter: (_: unknown, asked: number) => (card.samples === null ? null : asked === 2 ? true : card.samples) };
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

  it("leaves out what nobody would find in it, only while it is drawn", () => {
    const { grass, mirrored, draw } = pond();
    draw(new PerspectiveCamera());
    expect(mirrored).toEqual([false]);
    expect(grass.visible).toBe(true);
  });
});
