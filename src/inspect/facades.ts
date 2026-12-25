import { DataUtils, HalfFloatType, PerspectiveCamera, RGBAFormat, WebGLRenderTarget } from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";

type Point = readonly [x: number, y: number, z: number];
export type WallView = Readonly<{ eye: Point; at: Point }>;

const PICTURE = { width: 24, height: 16, fov: 40 } as const;

const middleOf = (values: readonly number[]): number => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

export function wallLights(renderer: WebGLRenderer, { scene, hidden }: Readonly<{ scene: Scene; hidden: readonly Object3D[] }>, views: readonly WallView[]): number[] {
  const { width, height, fov } = PICTURE;
  const camera = new PerspectiveCamera(fov, width / height, 0.1, 60);
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, format: RGBAFormat });
  const raw = new Uint16Array(width * height * 4);
  const covering = hidden.filter(({ visible }) => visible);
  for (const item of covering) item.visible = false;
  const before = renderer.getRenderTarget();
  const lights = views.map(({ eye, at }) => {
    camera.position.set(...eye);
    camera.lookAt(...at);
    camera.updateMatrixWorld();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, raw);
    const channel = (pixel: number, offset: number): number => DataUtils.fromHalfFloat(raw[pixel * 4 + offset] ?? 0);
    return middleOf(Array.from({ length: width * height }, (_, pixel) => 0.2126 * channel(pixel, 0) + 0.7152 * channel(pixel, 1) + 0.0722 * channel(pixel, 2)));
  });
  renderer.setRenderTarget(before);
  target.dispose();
  for (const item of covering) item.visible = true;
  return lights;
}
