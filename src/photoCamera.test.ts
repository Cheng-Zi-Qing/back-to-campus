import { Group, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import reference from "../schools/ui/references/jessup_corner.json";
import { standAtPhoto } from "./photoCamera";

const [width, height] = reference.size as [number, number];
const [groove] = reference.levels;

function pixelSeen(spot: Vector3, turn: number): readonly [number, number] {
  const site = new Group();
  site.rotation.y = turn;
  site.updateMatrixWorld();
  const camera = new PerspectiveCamera();
  standAtPhoto(camera, site, { size: [width, height], focal: reference.focal, eye: reference.solved.eye, turn: reference.solved.turn }, { x: width / 2, y: height / 2, height }, width / height);
  camera.updateMatrixWorld();
  const seen = site.localToWorld(spot.clone()).project(camera);
  return [((seen.x + 1) / 2) * width, ((1 - seen.y) / 2) * height];
}

describe("standAtPhoto", () => {
  it.each([0, -1.2])("puts a measured corner joint on the pixel it has in the photo when the site is turned %f", (turn) => {
    const [x, y] = pixelSeen(new Vector3(0, groove?.height ?? NaN, 0), turn);
    const [seenX, seenY] = groove?.front[0] as [number, number];
    expect(Math.abs(x - seenX)).toBeLessThan(4);
    expect(Math.abs(y - seenY)).toBeLessThan(4);
  });
});
