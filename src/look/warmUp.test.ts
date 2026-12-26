import { BoxGeometry, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, Texture } from "three";
import { describe, expect, it } from "vitest";
import { compileAhead, picturesInView } from "./warmUp";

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

describe("compiling for a thing that arrives later", () => {
  it("waits for the very programs it asked for, compiled for the picture they are drawn into", async () => {
    let checks = 0;
    const old = { isReady: () => true };
    const fresh = { isReady: () => (checks += 1) > 2 };
    const programs: unknown[] = [old];
    const targets: unknown[] = [];
    let current: unknown = null;
    const target = { name: "picture" };
    const renderer = { info: { programs }, getRenderTarget: () => current, setRenderTarget: (next: unknown) => { current = next; }, compile: () => { targets.push(current); programs.push(fresh); } };
    await compileAhead(renderer as unknown as Parameters<typeof compileAhead>[0], new Object3D(), { scene: new Scene(), camera: new PerspectiveCamera(), target } as unknown as Parameters<typeof compileAhead>[2]);
    expect(targets).toEqual([target]);
    expect(current).toBeNull();
    expect(checks).toBe(3);
  });
});
