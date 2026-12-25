import { BoxGeometry, Matrix4 } from "three";
import { addRoundColumns } from "./curvedBands";
import type { Kit } from "./facade";
import type { PlanPoint } from "./parts";

export type LightMast = Readonly<{ spot: PlanPoint; toward: PlanPoint; foot: number; top: number }>;
const POLE = { low: 0.34, high: 0.22, jointShare: 0.55 } as const;
export const MAST_HEAD = { wide: 6, high: 2.6, rows: 3, lamps: 8, lamp: 0.52, reach: 0.45 } as const;

const HOUSING = 0.35;
const FACE = 0.03;
const FACE_SHARE = 0.84;

export function addLightMast(kit: Kit, { spot, toward, foot, top }: LightMast): void {
  const joint = foot + (top - foot) * POLE.jointShare;
  addRoundColumns(kit, { spots: [spot], radius: POLE.low, bottom: foot, top: joint, material: "fin" });
  addRoundColumns(kit, { spots: [spot], radius: POLE.high, bottom: joint, top: top - 0.3, material: "fin" });
  const turned = new Matrix4().makeRotationY(Math.atan2(toward.x - spot.x, toward.z - spot.z)).setPosition(spot.x, 0, spot.z);
  const { wide, high, rows, lamps, lamp, reach } = MAST_HEAD;
  for (let row = 0; row < rows; row++) {
    const level = top - lamp / 2 - (row * (high - lamp)) / (rows - 1);
    kit.add("fin", new BoxGeometry(wide, 0.1, 0.12).translate(0, level - lamp / 2, reach / 2), turned);
    for (let index = 0; index < lamps; index++) {
      const across = (index / (lamps - 1) - 0.5) * (wide - lamp);
      kit.add("steel", new BoxGeometry(lamp, lamp, HOUSING).translate(across, level, reach), turned);
      kit.add("floodLamp", new BoxGeometry(lamp * FACE_SHARE, lamp * FACE_SHARE, FACE).translate(across, level, reach + (HOUSING + FACE) / 2), turned);
    }
  }
}
