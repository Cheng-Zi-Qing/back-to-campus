import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { wallGeometry } from "./parts";
import type { FacadeFrame, Opening } from "./parts";

export type FinZone = Readonly<{ left: number; right: number; top: number; bottom: number }>;
export type FinWindow = Readonly<{ opening: Opening; zone: FinZone }>;
export type FinWall = Readonly<{ foot: number; top: number; pitch: number; wall: FacadeMaterial; fin: FacadeMaterial; windows: readonly FinWindow[] }>;

const REVEAL = 0.3;
const FIN = { apart: 0.21, wide: 0.06, out: 0.14 } as const;
const BACKING = 0.02;
const GAP = 0.02;

export type FinSpan = Readonly<{ x: number; bottom: number; top: number }>;

export function finSpans({ opening, zone }: FinWindow): readonly FinSpan[] {
  const count = Math.max(1, Math.round((zone.right - zone.left) / FIN.apart));
  const [windowLeft, windowRight, windowTop] = [opening.x - opening.width / 2, opening.x + opening.width / 2, opening.bottom + opening.height];
  return Array.from({ length: count }, (_, index) => zone.left + ((index + 0.5) * (zone.right - zone.left)) / count).flatMap((x) =>
    x < windowLeft || x > windowRight
      ? [{ x, bottom: zone.bottom, top: zone.top }]
      : [{ x, bottom: zone.bottom, top: opening.bottom - GAP }, { x, bottom: windowTop + GAP, top: zone.top }].filter(({ bottom, top }) => top - bottom > 0.1));
}

export function addFinWall(kit: Kit, frame: FacadeFrame, { foot, top, pitch, wall, fin, windows }: FinWall): void {
  kit.add(wall, wallGeometry({ width: frame.width, bottom: foot, top, openings: windows.map(({ opening }) => opening), reveal: REVEAL }), frame.matrix);
  for (const window of windows) {
    addGlazing(kit, frame, window.opening);
    addZone(kit, frame, window, { fin, pitch });
  }
}

function addGlazing(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening): void {
  addBox(kit, frame, "glass", { x, bottom, top: bottom + height, width, back: -REVEAL, front: -REVEAL + 0.04 });
  for (const level of [bottom + 0.04, bottom + height * 0.48, bottom + height - 0.04]) addBox(kit, frame, "steel", { x, bottom: level - 0.04, top: level + 0.04, width, back: -REVEAL, front: -REVEAL + 0.14 });
  for (const side of [-1, 1]) addBox(kit, frame, "steel", { x: x + (side * (width - 0.06)) / 2, bottom, top: bottom + height, width: 0.06, back: -REVEAL, front: -REVEAL + 0.14 });
}

function addZone(kit: Kit, frame: FacadeFrame, window: FinWindow, { fin, pitch }: Pick<FinWall, "fin" | "pitch">): void {
  const { opening, zone } = window;
  const back = (left: number, right: number, [bottom, top]: readonly [number, number]): void => {
    if (right - left < 0.05 || top - bottom < 0.05) return;
    addBox(kit, frame, "fin", { x: (left + right) / 2, bottom, top, width: right - left, back: 0, front: BACKING });
    for (let level = Math.ceil(bottom / pitch) * pitch; level <= top + 1e-6; level += pitch) addBox(kit, frame, "steel", { x: (left + right) / 2, bottom: level - 0.03, top: level + 0.03, width: right - left, back: BACKING, front: FIN.out + 0.01 });
  };
  const [windowLeft, windowRight, windowTop] = [opening.x - opening.width / 2, opening.x + opening.width / 2, opening.bottom + opening.height];
  back(zone.left, windowLeft, [zone.bottom, zone.top]);
  back(windowRight, zone.right, [zone.bottom, zone.top]);
  back(windowLeft, windowRight, [zone.bottom, opening.bottom]);
  back(windowLeft, windowRight, [windowTop, zone.top]);
  for (const { x, bottom, top } of finSpans(window)) addBox(kit, frame, fin, { x, bottom, top, width: FIN.wide, back: BACKING, front: FIN.out });
}
