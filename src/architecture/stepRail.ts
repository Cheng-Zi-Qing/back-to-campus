import { BoxGeometry, Matrix4 } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";

export type StepRail = Readonly<{ x: number; floor: number; run: readonly [from: number, to: number]; drop: number; high: number; material: FacadeMaterial }>;
const THICK = 0.05;
const POST = 0.06;

export function addStepRail(kit: Kit, frame: FacadeFrame, { x, floor, run: [from, to], drop, high, material }: StepRail): void {
  for (const [out, foot] of [[from, floor], [to, floor - drop]] as const) addBox(kit, frame, material, { x, bottom: foot - 0.1, top: foot + high, width: POST, back: out - POST / 2, front: out + POST / 2 });
  const slope = new Matrix4().makeRotationX(Math.atan2(drop, to - from));
  for (const share of [0.5, 1]) {
    const middle = new Matrix4().makeTranslation(x, floor - drop / 2 + high * share, (from + to) / 2);
    kit.add(material, new BoxGeometry(THICK, THICK, Math.hypot(to - from, drop)), frame.matrix.clone().multiply(middle).multiply(slope));
  }
}
