import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame, Opening } from "./parts";

export type SunScreen = Readonly<{ opening: Opening; slat: FacadeMaterial; backing: FacadeMaterial; edge: FacadeMaterial; flare?: number }>;
export type ScreenedWindow = Readonly<{ from: number; to: number; bottom: number; height: number; screen: number }>;

export const SLAT_PITCH = 0.2;
const SLAT = { height: 0.09, back: 0.05, front: 0.13 } as const;
const BACKING = 0.03;
const EDGE = 0.03;

export const flareAt = (share: number, flare: number): number => flare * share ** 2.5;

export function addSunScreen(kit: Kit, frame: FacadeFrame, { opening: { x, bottom, width, height }, slat, backing, edge, flare = 0 }: SunScreen): void {
  const count = Math.max(1, Math.round(height / SLAT_PITCH));
  const pitch = height / count;
  addBox(kit, frame, backing, { x, bottom, top: bottom + height, width, back: 0, front: BACKING });
  for (let index = 0; index < count; index++) {
    const low = bottom + index * pitch;
    const out = flareAt(1 - (index + 0.5) / count, flare);
    addBox(kit, frame, slat, { x, bottom: low + (pitch - SLAT.height) / 2, top: low + (pitch + SLAT.height) / 2, width, back: SLAT.back + out, front: SLAT.front + out });
    if (flare === 0) continue;
    for (const side of [-1, 1]) addBox(kit, frame, edge, { x: x + side * (width / 2), bottom: low, top: low + pitch, width: EDGE, back: SLAT.back + out - 0.03, front: SLAT.front + out + 0.03 });
  }
}

export const mirrored = (width: number) => ({ from, to, ...rest }: ScreenedWindow): ScreenedWindow => ({ ...rest, from: width - to, to: width - from });
