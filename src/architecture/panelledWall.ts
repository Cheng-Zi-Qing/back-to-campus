import { ExtrudeGeometry, Shape } from "three";
import type { Ring } from "../world/rings";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, placedIn } from "./parts";
import type { PlanPoint } from "./parts";

export type PanelledWall = Readonly<{ from: PlanPoint & Readonly<{ top: number }>; to: PlanPoint & Readonly<{ top: number }>; foot: number; thick: number; panel: number; stone: FacadeMaterial }>;
const PROUD = 0.05;
const STILE = 0.2;
const RAIL = 0.13;
const JOINT = { wide: 0.014, front: 0.004 } as const;

export function addPanelledWall(kit: Kit, { from, to, foot, thick, panel, stone }: PanelledWall): void {
  const frame = facadeFrame(from, to);
  const half = thick / 2;
  const topAt = (x: number): number => to.top + ((from.top - to.top) * x) / frame.width;
  const addBand = ({ low, front }: Readonly<{ low: (x: number) => number; front: number }>): void => {
    const side = new Shape().moveTo(0, low(0)).lineTo(frame.width, low(frame.width)).lineTo(frame.width, topAt(frame.width)).lineTo(0, topAt(0)).closePath();
    kit.add(stone, new ExtrudeGeometry(side, { depth: 2 * front, bevelEnabled: false }), placedIn(frame, 0, 0, -front));
  };
  addBand({ low: () => foot, front: half - PROUD });
  addBand({ low: (x) => topAt(x) - RAIL, front: half });
  const count = Math.max(1, Math.round(frame.width / panel));
  for (let stile = 0; stile <= count; stile++) {
    const x = Math.min(frame.width - STILE / 2, Math.max(STILE / 2, (stile * frame.width) / count));
    const top = Math.min(topAt(x - STILE / 2), topAt(x + STILE / 2)) - RAIL / 2;
    addBox(kit, frame, stone, { x, width: STILE, bottom: foot, top, back: -half + 0.002, front: half - 0.002 });
    if (stile > 0 && stile < count) addBox(kit, frame, "darkRoof", { x, width: JOINT.wide, bottom: foot, top: topAt(x) + JOINT.front, back: -half - JOINT.front, front: half + JOINT.front });
  }
}

export function panelledWallRing({ from, to, thick }: Pick<PanelledWall, "from" | "to" | "thick">): Ring {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [sideX, sideZ] = [((to.z - from.z) / length) * (thick / 2), (-(to.x - from.x) / length) * (thick / 2)];
  const corners: Ring = [[from.x + sideX, from.z + sideZ], [to.x + sideX, to.z + sideZ], [to.x - sideX, to.z - sideZ], [from.x - sideX, from.z - sideZ]];
  return corners.map(([x, z]) => [x + 0, z + 0] as const);
}
