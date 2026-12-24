import { addIronFence } from "../../../src/architecture/ironFence";
import type { Kit } from "../../../src/architecture/facade";
import { addLightMast } from "../../../src/architecture/lightMast";
import { addDiscLamp } from "../../../src/architecture/discLamp";
import type { Ring } from "../../../src/world/rings";

const FIELD_CENTER = { x: -1241.7, z: 295.9 } as const;
const MAST_TOP = 38.5;
const MAST_FOOT = 7;
export const LIGHT_MASTS = [
  { x: -1325, z: 218.9 }, { x: -1158.9, z: 219.6 }, { x: -1157, z: 269.3 }, { x: -1157.5, z: 324.6 }, { x: -1184.1, z: 366.2 }, { x: -1319.1, z: 367.2 },
] as const;

const FENCE = { x: -1149.8, from: 226, to: 364, foot: 7.5, high: 2.6 } as const;
const LAMPS = [243, 265, 285, 307, 327, 349].map((z) => ({ x: -1151.8, z }));
const CORNER_FENCES = [[{ x: -1163.5, z: 219.5 }, { x: FENCE.x, z: FENCE.from }], [{ x: -1326.5, z: 232 }, { x: -1320.5, z: 214.5 }]] as const;
const HALF_THICK = 0.15;
export const FENCE_WALLS: readonly Ring[] = [[[FENCE.x - HALF_THICK, FENCE.from], [FENCE.x + HALF_THICK, FENCE.from], [FENCE.x + HALF_THICK, FENCE.to], [FENCE.x - HALF_THICK, FENCE.to]]];

export function addKinnickGrounds(kit: Kit): void {
  for (const spot of LIGHT_MASTS) addLightMast(kit, { spot, toward: FIELD_CENTER, foot: MAST_FOOT, top: MAST_TOP });
  for (const spot of LAMPS) addDiscLamp(kit, { spot, foot: FENCE.foot, high: 4.9 });
  for (const [from, to] of CORNER_FENCES) addIronFence(kit, { from, to, foot: FENCE.foot, high: FENCE.high });
  addIronFence(kit, { from: { x: FENCE.x, z: FENCE.from }, to: { x: FENCE.x, z: FENCE.to }, foot: FENCE.foot, high: FENCE.high });
}
