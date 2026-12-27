import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn, quadsGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

export type GlassCage = Readonly<{
  from?: number; to?: number; bottom: number; top: number; posts: readonly number[]; bars: readonly number[]; glass: FacadeMaterial; bar: FacadeMaterial;
}>;
const MULLION = { wide: 0.09, high: 0.1, back: -0.1, front: 0.05, step: 0.02 } as const;

export function addGlassCage(kit: Kit, frame: FacadeFrame, { from = 0, to = frame.width, bottom, top, posts, bars, glass, bar }: GlassCage): void {
  const { wide, high, back, front, step } = MULLION;
  kit.add(glass, quadsGeometry([[[from, bottom, 0], [to, bottom, 0], [to, top, 0], [from, top, 0]]]), placedIn(frame, 0, 0, 0));
  for (const x of [from + wide / 2, ...posts, to - wide / 2]) addBox(kit, frame, bar, { x, bottom, top, width: wide, back, front });
  for (const height of bars) addBox(kit, frame, bar, { x: (from + to) / 2, bottom: height - high / 2, top: height + high / 2, width: to - from - step, back: back + step, front: front - step });
}

export const evenPosts = (width: number, apart: number): readonly number[] => {
  const bays = Math.max(1, Math.round(width / apart));
  return Array.from({ length: bays - 1 }, (_, index) => ((index + 1) * width) / bays);
};
