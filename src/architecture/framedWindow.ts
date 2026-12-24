import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type FramedWindow = Readonly<{ left: number; right: number; bottom: number; top: number; panes: number; surround?: FacadeMaterial; glass?: FacadeMaterial; screens?: readonly (readonly [bottom: number, top: number])[] }>;
const SURROUND = { wide: 0.28, front: 0.16 } as const;
const GLASS_FRONT = 0.05;
const MULLION = { wide: 0.1, front: 0.11 } as const;

function clearSpans({ bottom, top, screens = [] }: Pick<FramedWindow, "bottom" | "top" | "screens">): readonly (readonly [number, number])[] {
  const starts = [bottom, ...screens.map(([, high]) => high)];
  const ends = [...screens.map(([low]) => low), top];
  return starts.flatMap((low, index) => ((ends[index] ?? top) > low ? [[low, ends[index] ?? top] as const] : []));
}

export function addFramedWindow(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, panes, surround = "precast", glass = "curtainGlass", screens = [] }: FramedWindow): void {
  const middle = (left + right) / 2;
  for (const [low, high] of clearSpans({ bottom, top, screens })) addBox(kit, frame, glass, { x: middle, bottom: low, top: high, width: right - left, back: 0.01, front: GLASS_FRONT });
  for (const [low, high] of screens) addBox(kit, frame, "frostedGlass", { x: middle, bottom: low, top: high, width: right - left, back: 0.01, front: GLASS_FRONT });
  for (let pane = 1; pane < panes; pane++) addBox(kit, frame, "bronze", { x: left + ((right - left) * pane) / panes, bottom, top, width: MULLION.wide, back: GLASS_FRONT, front: MULLION.front });
  for (const x of [left - SURROUND.wide / 2, right + SURROUND.wide / 2]) addBox(kit, frame, surround, { x, bottom: bottom - SURROUND.wide, top: top + SURROUND.wide, width: SURROUND.wide, back: 0, front: SURROUND.front });
  for (const low of [bottom - SURROUND.wide, top]) addBox(kit, frame, surround, { x: middle, bottom: low, top: low + SURROUND.wide, width: right - left, back: 0, front: SURROUND.front });
}
