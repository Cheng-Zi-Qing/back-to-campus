import { CylinderGeometry, Matrix4 } from "three";
import type { Kit } from "./facade";
import { turned } from "./parts";

export type LanternPost = Readonly<{ x: number; z: number; ground: number; high: number }>;

const SIDES = 8;
const LANTERN = { high: 0.62, foot: 0.12, head: 0.2, roof: 0.27, tip: 0.16 } as const;
const SHAFT = [[0.25, -0.2], [0.25, 0.12], [0.2, 0.16], [0.19, 0.42], [0.12, 0.62], [0.11, 0.7], [0.075, 0.78]] as const;

export function addLanternPost(kit: Kit, { x, z, ground, high }: LanternPost): void {
  const at = new Matrix4().makeTranslation(x, ground, z);
  const neck = high - LANTERN.tip - LANTERN.high;
  kit.add("bronze", turned([...SHAFT, [0.055, neck - 0.2], [0.1, neck - 0.17], [0.06, neck - 0.12], [LANTERN.foot, neck]], SIDES * 2), at);
  const part = (geometry: CylinderGeometry, y: number): Matrix4 => at.clone().multiply(new Matrix4().makeTranslation(0, y + geometry.parameters.height / 2, 0));
  const glass = new CylinderGeometry(LANTERN.head - 0.015, LANTERN.foot, LANTERN.high, SIDES, 1, true);
  kit.add("opalGlobe", glass, part(glass, neck));
  for (let side = 0; side < SIDES; side++) {
    const turn = ((side + 0.5) * 2 * Math.PI) / SIDES;
    const lean = Math.atan2(LANTERN.head - LANTERN.foot, LANTERN.high);
    const rib = new CylinderGeometry(0.012, 0.012, LANTERN.high, 5);
    const middle = (LANTERN.head + LANTERN.foot) / 2;
    kit.add("bronze", rib, part(rib, neck).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeTranslation(middle, 0, 0)).multiply(new Matrix4().makeRotationZ(-lean)));
  }
  const roof = new CylinderGeometry(0.03, LANTERN.roof, LANTERN.tip, SIDES);
  kit.add("bronze", roof, part(roof, neck + LANTERN.high));
}
