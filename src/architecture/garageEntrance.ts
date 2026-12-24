import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type GarageEntrance = Readonly<{ x: number; width: number; floor: number; top: number; face: number; stone: FacadeMaterial; beamBottom: number; clearanceBarAt: number }>;

const ROOM_DEEP = 14;
const JAMB_DEEP = 0.67;
const LINING = 0.3;
const BAR = { width: 2.85, high: 0.35, gap: 0.05, out: 0.16 } as const;
const LIGHTS_AT = [-4, -8, -12] as const;

export function addGarageEntrance(kit: Kit, frame: FacadeFrame, { x, width, floor, top, face, stone, beamBottom, clearanceBarAt }: GarageEntrance): void {
  const foot = floor - LINING;
  for (const side of [-1, 1]) {
    const edge = x + side * (width / 2 + LINING / 2);
    addBox(kit, frame, stone, { x: edge, bottom: foot, top: top + LINING, width: LINING, back: -JAMB_DEEP, front: 0 });
    addBox(kit, frame, "darkRoof", { x: edge, bottom: foot, top: top + LINING, width: LINING, back: -ROOM_DEEP, front: -JAMB_DEEP });
  }
  addBox(kit, frame, "concrete", { x, bottom: foot, top: floor, width, back: -ROOM_DEEP, front: face });
  addBox(kit, frame, "darkRoof", { x, bottom: top, top: top + LINING, width, back: -ROOM_DEEP, front: 0 });
  addBox(kit, frame, stone, { x, bottom: beamBottom, top, width, back: -JAMB_DEEP - LINING, front: -JAMB_DEEP });
  addBox(kit, frame, "bronze", { x, bottom: foot, top, width, back: -ROOM_DEEP - LINING, front: -ROOM_DEEP });
  for (const back of LIGHTS_AT) addBox(kit, frame, "downlight", { x, bottom: top - 0.08, top, width: 1.2, back, front: back + 0.2 });
  addBox(kit, frame, "bronze", { x: clearanceBarAt, bottom: top + BAR.gap, top: top + BAR.gap + BAR.high, width: BAR.width, back: face, front: face + BAR.out });
}
