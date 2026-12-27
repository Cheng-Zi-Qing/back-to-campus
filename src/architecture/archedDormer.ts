import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side } from "./facade";
import { addLowArchWall } from "./lowArch";
import { addPlainWall } from "./parapetBlock";
import { addPitchedRoof } from "./pitchedRoof";
import { addGablePeak } from "./romanesque";

export type ArchedDormer = Readonly<{ plot: Plot; side: Side; foot: number; top: number; peak: number; window: Readonly<{ width: number; sill: number; springing: number }>; roof: FacadeMaterial; trim: FacadeMaterial }>;
const SIDE_NAMES = ["north", "east", "south", "west"] as const;
const FRONT = 0.16;
const PILASTER = { wide: 0.2, out: 0.07, cap: 0.14, capPast: 0.05 } as const;
const KEYSTONE = { wide: 0.13, high: 0.24, out: 0.12 } as const;
const SILL = { high: 0.12, out: 0.13 } as const;
const RING = 0.1;
const OVERHANG = 0.14;
const COPING_ABOVE_PEAK = 0.12;

export function addArchedDormer(kit: Kit, { plot, side, foot, top, peak, window: { width, sill, springing }, roof, trim }: ArchedDormer): void {
  const front = frameOf(plot, side);
  const [x, radius] = [front.width / 2, width / 2];
  addLowArchWall(kit, front, { bottom: foot, top, depth: FRONT, wall: trim, trim, arches: [{ x, width, sill, springing, rise: radius, panes: [3, 2], crown: "round", isCrossed: true, surround: RING, bars: trim }] });
  for (const cheek of SIDE_NAMES.filter((name) => name !== side)) addPlainWall(kit, frameOf(plot, cheek), { bottom: foot, top, material: roof });
  addGablePeak(kit, front, { base: top, peak: peak - COPING_ABOVE_PEAK, coping: trim, wall: trim });
  addPitchedRoof(kit, { plot, ridge: side === "north" || side === "south" ? "z" : "x", eaves: top, peak, overhang: OVERHANG, material: roof });
  for (const at of [PILASTER.wide / 2, front.width - PILASTER.wide / 2]) {
    addBox(kit, front, trim, { x: at, bottom: foot, top: top - PILASTER.cap, width: PILASTER.wide, back: 0, front: PILASTER.out });
    addBox(kit, front, trim, { x: at, bottom: top - PILASTER.cap, top, width: PILASTER.wide + 2 * PILASTER.capPast, back: 0, front: PILASTER.out + PILASTER.capPast });
  }
  addBox(kit, front, trim, { x, bottom: springing + radius, top: springing + radius + KEYSTONE.high, width: KEYSTONE.wide, back: 0, front: KEYSTONE.out });
  addBox(kit, front, trim, { x, bottom: foot, top: foot + SILL.high, width: front.width + 2 * PILASTER.capPast, back: 0, front: SILL.out });
}
