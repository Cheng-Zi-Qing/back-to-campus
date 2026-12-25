import type { Camera, Scene, Texture, WebGLRenderer, WebGLRenderTarget } from "three";
import { breathe } from "../app/breathe";

type FirstFrame = Readonly<{ scene: Scene; camera: Camera; target: WebGLRenderTarget; pictures: readonly Texture[] }>;

export async function warmUp(renderer: WebGLRenderer, { scene, camera, target, pictures }: FirstFrame): Promise<void> {
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const compiled = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(before);
  for (const picture of pictures) {
    await breathe();
    renderer.initTexture(picture);
  }
  await compiled;
}
