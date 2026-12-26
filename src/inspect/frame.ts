import type { Object3D, WebGLRenderer } from "three";
import type { Part } from "../world/parts";

export type Hidden = Part | "shadows";
export type Saving = Readonly<{ whole: number; saved: number }>;
export type FrameWork = Readonly<{ calls: number; triangles: number; milliseconds: number }>;
type Stage = Readonly<{ draw: () => void; thingsOf: (part: Part) => readonly Object3D[] }>;

export function drawFrames(renderer: WebGLRenderer, { draw, thingsOf }: Stage, { without, frames }: Readonly<{ without: Hidden | undefined; frames: number }>): FrameWork {
  const { info } = renderer;
  const card = renderer.getContext();
  const resets = info.autoReset;
  const hidden = (without === undefined || without === "shadows" ? [] : thingsOf(without)).filter(({ visible }) => visible);
  for (const thing of hidden) thing.visible = false;
  renderer.shadowMap.autoUpdate = without !== "shadows";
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
  return work;
}

type EffectStage = Readonly<{ draw: () => void; leaveOut: () => () => void; now: () => number }>;

const middleOf = (values: readonly number[]): number => values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)] ?? 0;

export function savedWithout(renderer: WebGLRenderer, { draw, leaveOut, now }: EffectStage, pairs: number): Saving {
  const card = renderer.getContext();
  const pixel = new Uint8Array(4);
  const drawToTheEnd = (): void => {
    draw();
    card.readPixels(0, 0, 1, 1, card.RGBA, card.UNSIGNED_BYTE, pixel);
  };
  const timeOfSettledPicture = (): number => {
    drawToTheEnd();
    const start = now();
    drawToTheEnd();
    return now() - start;
  };
  const measured = Array.from({ length: pairs }, () => {
    const whole = timeOfSettledPicture();
    const putBack = leaveOut();
    const rest = timeOfSettledPicture();
    putBack();
    return { whole, saved: whole - rest };
  });
  return { whole: middleOf(measured.map(({ whole }) => whole)), saved: middleOf(measured.map(({ saved }) => saved)) };
}
