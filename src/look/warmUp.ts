import { Frustum, Material, Matrix4, Mesh, Texture } from "three";
import type { Camera, Object3D, Scene, WebGLProgram, WebGLRenderer, WebGLRenderTarget } from "three";
import { breathe } from "../app/breathe";

type FirstFrame = Readonly<{ scene: Scene; camera: Camera; target: WebGLRenderTarget; pictures: readonly Texture[] }>;

export async function warmUp(renderer: WebGLRenderer, { scene, camera, target, pictures }: FirstFrame): Promise<void> {
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const compiled = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(before);
  await compiled;
  await cardIsDone(renderer);
  for (const picture of new Set([...pictures, ...picturesInView(scene, camera)])) {
    renderer.initTexture(picture);
    await cardIsDone(renderer);
  }
}

type Newcomer = Readonly<{ scene: Scene; camera: Camera; target: WebGLRenderTarget }>;
type Compiler = Pick<WebGLRenderer, "getRenderTarget" | "setRenderTarget" | "compile"> & Readonly<{ info: Readonly<{ programs: readonly WebGLProgram[] | null }> }>;

export async function compileAhead(renderer: Compiler, thing: Object3D, { scene, camera, target }: Newcomer): Promise<void> {
  const known = new Set(renderer.info.programs);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.compile(thing, camera, scene);
  renderer.setRenderTarget(before);
  const fresh = (renderer.info.programs ?? []).filter((program) => !known.has(program)).map((program) => program as unknown as Readonly<{ isReady: () => boolean }>);
  while (!fresh.every((program) => program.isReady())) await breathe();
}

export function picturesInView(scene: Scene, camera: Camera): ReadonlySet<Texture> {
  scene.updateMatrixWorld();
  camera.updateMatrixWorld();
  const view = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const found = new Set<Texture>();
  scene.traverseVisible((part) => {
    if (!(part instanceof Mesh) || (part.frustumCulled && !view.intersectsObject(part))) return;
    for (const material of [part.material].flat()) for (const picture of picturesOn(material)) found.add(picture);
  });
  return found;
}

const picturesOn = (material: unknown): Texture[] =>
  material instanceof Material ? Object.values(material).filter((value): value is Texture => value instanceof Texture && !value.isRenderTargetTexture && Boolean(value.image)) : [];

async function cardIsDone(renderer: WebGLRenderer): Promise<void> {
  const card = renderer.getContext() as WebGL2RenderingContext;
  const fence = card.fenceSync(card.SYNC_GPU_COMMANDS_COMPLETE, 0);
  card.flush();
  await breathe();
  if (fence === null) return;
  while (card.getSyncParameter(fence, card.SYNC_STATUS) === card.UNSIGNALED && !card.isContextLost()) await breathe();
  card.deleteSync(fence);
}
