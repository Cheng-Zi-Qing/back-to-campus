import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type GarageEntrance = Readonly<{ x: number; width: number; floor: number; top: number; face: number; stone: FacadeMaterial; beamBottom: number; clearanceBarAt?: number; clearanceBarWide?: number; jamb?: number }>;

const ROOM_DEEP = 14;
const DAYLIT = 2.4;
const JAMB_DEEP = 0.67;
const LINING = 0.3;
const BAR = { high: 0.35, gap: 0.05, out: 0.16 } as const;
const BAR_WIDE = 2.85;
const LIGHTS_AT = [-5, -9, -13] as const;
const COLUMNS = { back: -8, wide: 0.55, spacing: 2.6 } as const;

export function addGarageEntrance(kit: Kit, frame: FacadeFrame, { x, width, floor, top, face, stone, beamBottom, clearanceBarAt, clearanceBarWide = BAR_WIDE, jamb = 0 }: GarageEntrance): void {
  const foot = floor - LINING;
  for (const side of [-1, 1]) {
    const edge = x + side * (width / 2 + LINING / 2);
    addBox(kit, frame, stone, { x: edge, bottom: foot, top: top + LINING, width: LINING, back: -JAMB_DEEP, front: 0 });
    addBox(kit, frame, "darkRoof", { x: edge, bottom: foot, top: top + LINING, width: LINING, back: -ROOM_DEEP, front: -JAMB_DEEP });
    if (jamb > 0) addBox(kit, frame, stone, { x: x + side * (width - jamb) / 2, bottom: foot, top, width: jamb, back: -JAMB_DEEP - LINING, front: -JAMB_DEEP });
    addBox(kit, frame, "darkRoof", { x: x + side * COLUMNS.spacing, bottom: foot, top, width: COLUMNS.wide, back: COLUMNS.back - COLUMNS.wide, front: COLUMNS.back });
  }
  addBox(kit, frame, "concrete", { x, bottom: foot, top: floor, width, back: -DAYLIT, front: face });
  addBox(kit, frame, "bronze", { x, bottom: foot, top: floor, width, back: -ROOM_DEEP, front: -DAYLIT });
  addBox(kit, frame, "darkRoof", { x, bottom: top, top: top + LINING, width, back: -ROOM_DEEP, front: 0 });
  addBox(kit, frame, stone, { x, bottom: beamBottom, top, width, back: -JAMB_DEEP - LINING, front: -JAMB_DEEP });
  addBox(kit, frame, "bronze", { x, bottom: foot, top, width, back: -ROOM_DEEP - LINING, front: -ROOM_DEEP });
  for (const back of LIGHTS_AT) addBox(kit, frame, "frostedGlass", { x, bottom: top - 0.08, top, width: 1.2, back, front: back + 0.2 });
  if (clearanceBarAt !== undefined) addBox(kit, frame, "bronze", { x: clearanceBarAt, bottom: top + BAR.gap, top: top + BAR.gap + BAR.high, width: clearanceBarWide, back: face, front: face + BAR.out });
}
