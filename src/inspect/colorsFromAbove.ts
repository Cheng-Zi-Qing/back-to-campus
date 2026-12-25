import { OrthographicCamera, Vector4 } from "three";
import type { Scene, WebGLRenderer } from "three";

type Spot = Readonly<{ x: number; z: number }>;
type Square = Readonly<{ meters: number; cells: number }>;
type Pixel = readonly [red: number, green: number, blue: number];
type Stage = Readonly<{ scene: Scene; groundAt: (x: number, z: number) => number }>;
const ABOVE_GROUND = 60;
const DEPTH = 120;

export function colorsFromAbove(renderer: WebGLRenderer, { scene, groundAt }: Stage, spots: readonly Spot[], { meters, cells }: Square): Pixel[][] {
  const half = meters / 2;
  const camera = new OrthographicCamera(-half, half, half, -half, 0, DEPTH);
  camera.rotation.set(-Math.PI / 2, 0, 0);
  const before = { target: renderer.getRenderTarget(), viewport: renderer.getViewport(new Vector4()), ratio: renderer.getPixelRatio(), redrawsShadows: renderer.shadowMap.autoUpdate };
  const gl = renderer.getContext();
  const size = cells / before.ratio;
  renderer.setRenderTarget(null);
  renderer.setViewport(0, 0, size, size);
  renderer.shadowMap.autoUpdate = false;
  const seen = spots.map(({ x, z }) => {
    camera.position.set(x, groundAt(x, z) + ABOVE_GROUND, z);
    camera.updateMatrixWorld();
    renderer.clear();
    renderer.render(scene, camera);
    const bytes = new Uint8Array(cells * cells * 4);
    gl.readPixels(0, 0, cells, cells, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    return Array.from({ length: cells * cells }, (_, pixel): Pixel => [bytes[pixel * 4] ?? 0, bytes[pixel * 4 + 1] ?? 0, bytes[pixel * 4 + 2] ?? 0]);
  });
  renderer.setViewport(before.viewport);
  renderer.setRenderTarget(before.target);
  renderer.shadowMap.autoUpdate = before.redrawsShadows;
  return seen;
}
