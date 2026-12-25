import { BoxGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Texture } from "three";
import { describe, expect, it } from "vitest";
import { picturesInView } from "./warmUp";

const picture = (): Texture => new Texture({ width: 1, height: 1 });
const boxAt = (z: number, map: Texture): Mesh => {
  const box = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ map }));
  box.position.z = z;
  return box;
};

describe("the pictures of the first view", () => {
  it("are those in front of the camera, each once, without the ones still on their way", () => {
    const [ahead, behind, empty] = [picture(), picture(), new Texture(null)];
    const scene = new Scene().add(boxAt(-5, ahead), boxAt(-8, ahead), boxAt(5, behind), boxAt(-6, empty));
    expect([...picturesInView(scene, new PerspectiveCamera())]).toEqual([ahead]);
  });
});
