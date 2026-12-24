import { BoxGeometry, Matrix4 } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type WallPoint = readonly [along: number, height: number];
export type Strut = Readonly<{ from: WallPoint; to: WallPoint; thick: number; back: number; front: number }>;

export function addStrut(kit: Kit, frame: FacadeFrame, material: FacadeMaterial, { from, to, thick, back, front }: Strut): void {
  const [across, up] = [to[0] - from[0], to[1] - from[1]];
  const middle = new Matrix4().makeTranslation((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (back + front) / 2);
  const lean = new Matrix4().makeRotationZ(Math.atan2(up, across));
  kit.add(material, new BoxGeometry(Math.hypot(across, up), thick, front - back), frame.matrix.clone().multiply(middle).multiply(lean));
}
