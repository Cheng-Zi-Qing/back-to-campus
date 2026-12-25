import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type Sunshade = Readonly<{ left: number; right: number; level: number; reach: number; material: FacadeMaterial }>;

const SLAT = { spacing: 0.2, deep: 0.09, thick: 0.05 } as const;
const ARM = { spacing: 1.5, wide: 0.07, high: 0.16 } as const;
const RAIL = 0.08;

export function addSunshade(kit: Kit, frame: FacadeFrame, { left, right, level, reach, material }: Sunshade): void {
  const [middle, width] = [(left + right) / 2, right - left];
  const slats = Math.floor((reach - RAIL) / SLAT.spacing);
  for (let slat = 0; slat < slats; slat++) {
    const back = 0.1 + slat * SLAT.spacing;
    addBox(kit, frame, material, { x: middle, bottom: level - SLAT.thick, top: level, width, back, front: back + SLAT.deep });
  }
  addBox(kit, frame, material, { x: middle, bottom: level - ARM.high, top: level, width, back: reach - RAIL, front: reach });
  const arms = Math.max(1, Math.round(width / ARM.spacing));
  for (let arm = 0; arm <= arms; arm++) {
    const x = left + ARM.wide / 2 + ((width - ARM.wide) * arm) / arms;
    addBox(kit, frame, material, { x, bottom: level - ARM.high, top: level - SLAT.thick, width: ARM.wide, back: 0, front: reach - RAIL });
  }
}
