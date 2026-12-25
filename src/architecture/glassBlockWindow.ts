import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { wallGeometry } from "./parts";
import type { FacadeFrame, Opening } from "./parts";

export type GlassBlockWindow = Opening & Readonly<{ vents: readonly number[]; cooler?: number; ventLook?: FacadeMaterial }>;
export type GlassBlockWall = Readonly<{ foot: number; top: number; wall: FacadeMaterial; windows: readonly GlassBlockWindow[]; sill?: FacadeMaterial }>;

const REVEAL = 0.18;
const VENT = { width: 0.62, high: 0.42, frame: 0.05 } as const;
const COOLER = { width: 0.66, high: 0.42, out: 0.38 } as const;
const SILL = { high: 0.1, out: 0.05 } as const;

export function addGlassBlockWall(kit: Kit, frame: FacadeFrame, { foot, top, wall, windows, sill = wall }: GlassBlockWall): void {
  kit.add(wall, wallGeometry({ width: frame.width, bottom: foot, top, openings: windows, reveal: REVEAL }), frame.matrix);
  for (const window of windows) addGlassBlockWindow(kit, frame, { ...window, sill });
}

function addGlassBlockWindow(kit: Kit, frame: FacadeFrame, { x, bottom, width, height, vents, cooler, ventLook = "glass", sill }: GlassBlockWindow & Readonly<{ sill: FacadeMaterial }>): void {
  addBox(kit, frame, "glassBlock", { x, bottom, top: bottom + height, width, back: -REVEAL - 0.08, front: -REVEAL + 0.02 });
  addBox(kit, frame, sill, { x, bottom: bottom - SILL.high, top: bottom + 0.02, width: width + 0.1, back: -REVEAL, front: SILL.out });
  for (const share of vents) {
    const middle = bottom + height * share;
    addBox(kit, frame, "sash", { x, bottom: middle - VENT.high / 2, top: middle + VENT.high / 2, width: VENT.width, back: -REVEAL, front: -REVEAL + 0.05 });
    addBox(kit, frame, ventLook, { x, bottom: middle - VENT.high / 2 + VENT.frame, top: middle + VENT.high / 2 - VENT.frame, width: VENT.width - 2 * VENT.frame, back: -REVEAL + 0.02, front: -REVEAL + 0.1 });
  }
  if (cooler === undefined) return;
  const middle = bottom + height * cooler;
  addBox(kit, frame, "paleMetal", { x, bottom: middle - COOLER.high / 2, top: middle + COOLER.high / 2, width: COOLER.width, back: -REVEAL, front: COOLER.out });
  addBox(kit, frame, "steel", { x, bottom: middle - COOLER.high / 2 + 0.06, top: middle + COOLER.high / 2 - 0.06, width: COOLER.width - 0.14, back: COOLER.out, front: COOLER.out + 0.01 });
}
