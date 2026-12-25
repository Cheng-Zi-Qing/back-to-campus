import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";
import type { Rect } from "./patchworkWall";

export type GlassGrid = Rect & Readonly<{ uprights: readonly number[]; rails: readonly number[]; glass: FacadeMaterial; bar: FacadeMaterial; out: number; wide?: number }>;
const PANE = 0.03;
const BAR = { wide: 0.07, deep: 0.07 } as const;

export function addGlassGrid(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, uprights, rails, glass, bar, out, wide = BAR.wide }: GlassGrid): void {
  const [x, width, half] = [(left + right) / 2, right - left, wide / 2];
  addBox(kit, frame, glass, { x, bottom, top, width, back: out - PANE, front: out });
  for (const at of [left + half, ...uprights.filter((spot) => spot > left + wide && spot < right - wide), right - half]) addBox(kit, frame, bar, { x: at, bottom, top, width: wide, back: out, front: out + BAR.deep });
  for (const level of [bottom + half, ...rails.filter((spot) => spot > bottom + wide && spot < top - wide), top - half]) addBox(kit, frame, bar, { x, bottom: level - half, top: level + half, width: width - 0.02, back: out, front: out + BAR.deep - 0.01 });
}
