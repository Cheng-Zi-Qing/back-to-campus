import type { Camera, Object3D, WebGLRenderer } from "three";
import type { Part } from "../world/parts";

export type FrameView = Readonly<{ heading: number; lift: number; without?: Part | "shadows" | undefined }>;
export type FrameWork = Readonly<{ calls: number; triangles: number; milliseconds: number }>;
type Stage = Readonly<{ camera: Camera; draw: () => void; thingsOf: (part: Part) => readonly Object3D[] }>;

export function drawFrames(renderer: WebGLRenderer, { camera, draw, thingsOf }: Stage, view: FrameView, frames: number): FrameWork {
  const { info } = renderer;
  const card = renderer.getContext();
  const [height, heading, resets] = [camera.position.y, camera.rotation.y, info.autoReset];
  camera.position.y = height + view.lift;
  camera.rotation.y = view.heading;
  camera.updateMatrixWorld();
  const hidden = (view.without === undefined || view.without === "shadows" ? [] : thingsOf(view.without)).filter(({ visible }) => visible);
  for (const thing of hidden) thing.visible = false;
  renderer.shadowMap.autoUpdate = view.without !== "shadows";
  info.autoReset = false;
  info.reset();
  const waitForCard = (): void => card.readPixels(0, 0, 1, 1, card.RGBA, card.UNSIGNED_BYTE, new Uint8Array(4));
  const spent = Array.from({ length: frames }, () => {
    const start = performance.now();
    draw();
    waitForCard();
    return performance.now() - start;
  }).toSorted((one, other) => one - other);
  const work = { calls: Math.round(info.render.calls / frames), triangles: Math.round(info.render.triangles / frames), milliseconds: spent[Math.floor(frames / 2)] ?? 0 };
  for (const thing of hidden) thing.visible = true;
  renderer.shadowMap.autoUpdate = true;
  info.autoReset = resets;
  camera.position.y = height;
  camera.rotation.y = heading;
  camera.updateMatrixWorld();
  return work;
}
