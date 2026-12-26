import { Frustum, Matrix4, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../../random";
import { isTileInSight, tileOf } from "./grassTiles";

const LAWN = { reach: 26, across: 8 };
const SPAN = LAWN.reach * 2;
const STRAY = 0.3;

function lookingFrom(x: number, z: number, heading: number, pitch: number) {
  const camera = new PerspectiveCamera(58, 16 / 9, 0.1, 4000);
  camera.rotation.order = "YXZ";
  camera.position.set(x, 1.7, z);
  camera.rotation.set(pitch, heading, 0);
  camera.updateMatrixWorld();
  return { eye: camera.position, frustum: new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)) };
}

const wrapped = (spot: number, eye: number): number => eye + ((((spot * SPAN - eye) % SPAN) + SPAN) % SPAN) - SPAN / 2;

describe("the tiles of the grass round the viewer", () => {
  it("never leave out a blade that is in sight, wherever one stands and looks", () => {
    const random = createSeededRandom(5);
    for (let turn = 0; turn < 3000; turn++) {
      const view = lookingFrom((random() - 0.5) * 3000, (random() - 0.5) * 3000, random() * 7, (random() - 0.5) * 2);
      const spot = [random(), random()] as const;
      const [x, z] = [wrapped(spot[0], view.eye.x), wrapped(spot[1], view.eye.z)];
      const isGrown = Math.hypot(x - view.eye.x, z - view.eye.z) < LAWN.reach;
      const root = view.eye.clone().set(x + (random() - 0.5) * STRAY, random() * 0.1, z + (random() - 0.5) * STRAY);
      if (isGrown && view.frustum.containsPoint(root)) expect(isTileInSight(tileOf(spot, LAWN.across), LAWN, view)).toBe(true);
    }
  });

  it("leave out most of the lawn, since it lies behind or beside the viewer", () => {
    const view = lookingFrom(312, -87, 0.7, 0);
    const tiles = Array.from({ length: LAWN.across ** 2 }, (_, tile) => tile);
    const drawn = tiles.filter((tile) => isTileInSight(tile, LAWN, view));
    expect(drawn.length).toBeGreaterThan(4);
    expect(drawn.length / tiles.length).toBeLessThan(0.5);
  });
});
