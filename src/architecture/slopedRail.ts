import { BoxGeometry, Matrix4, Vector3 } from "three";
import { requirePresent } from "../invariant";
import type { FacadeMaterial, Kit } from "./facade";

export type RailPoint = Readonly<{ x: number; y: number; z: number }>;
export type SlopedRail = Readonly<{ path: readonly RailPoint[]; high: number; material: FacadeMaterial; look: "pickets" | "posts" }>;
const POST = { step: 1.6, wide: 0.055, sunk: 0.08 } as const;
const PICKET = { step: 0.13, wide: 0.018, low: 0.1 } as const;
const BAR = 0.045;

export function addSlopedRail(kit: Kit, { path, high, material, look }: SlopedRail): void {
  path.slice(1).forEach((to, index) => addSpan(kit, { from: requirePresent(path[index], "rail point"), to, high, material, look }));
}

type Span = Omit<SlopedRail, "path"> & Readonly<{ from: RailPoint; to: RailPoint }>;

function addSpan(kit: Kit, { from, to, high, material, look }: Span): void {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const flat = Math.hypot(dx, dz);
  const turn = -Math.atan2(dz, dx);
  const upright = (share: number, wide: number, [bottom, top]: readonly [number, number]): void => {
    const at = new Matrix4().makeRotationY(turn).setPosition(from.x + dx * share, from.y + dy * share + (bottom + top) / 2, from.z + dz * share);
    kit.add(material, new BoxGeometry(wide, top - bottom, wide), at);
  };
  const evenly = (step: number): readonly number[] => {
    const count = Math.max(1, Math.round(flat / step));
    return Array.from({ length: count + 1 }, (_, index) => index / count);
  };
  for (const share of evenly(POST.step)) upright(share, POST.wide, [-POST.sunk, high - BAR / 2]);
  if (look === "pickets") for (const share of evenly(PICKET.step)) upright(share, PICKET.wide, [PICKET.low, high - BAR]);
  const tilt = new Matrix4().makeRotationZ(Math.atan2(dy, flat));
  for (const level of look === "pickets" ? [PICKET.low, high - BAR / 2] : [high / 2, high - BAR / 2]) {
    const middle = new Vector3(from.x + dx / 2, from.y + dy / 2 + level, from.z + dz / 2);
    kit.add(material, new BoxGeometry(Math.hypot(flat, dy) + BAR, BAR, BAR), new Matrix4().makeRotationY(turn).setPosition(middle).multiply(tilt));
  }
}
