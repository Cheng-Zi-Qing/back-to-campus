import { BoxGeometry, Matrix4 } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type PiercedScreen = Readonly<{ left: number; right: number; bottom: number; top: number; cell: number; material: FacadeMaterial; back: number; front: number }>;
const BAR_SHARE = 0.16;

export function addPiercedScreen(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, cell, material, back, front }: PiercedScreen): void {
  const [columns, rows] = [Math.max(1, Math.round((right - left) / cell)), Math.max(1, Math.round((top - bottom) / cell))];
  const [wide, high] = [(right - left) / columns, (top - bottom) / rows];
  const bar = cell * BAR_SHARE;
  for (let column = 0; column <= columns; column++) addBox(kit, frame, material, { x: left + column * wide, bottom, top, width: bar, back, front });
  for (let row = 0; row <= rows; row++) addBox(kit, frame, material, { x: (left + right) / 2, bottom: bottom + row * high - bar / 2, top: bottom + row * high + bar / 2, width: right - left, back, front });
  const diagonal = new BoxGeometry(Math.hypot(wide, high) - bar, bar, (front - back) * 0.8);
  for (let index = 0; index < columns * rows; index++) {
    const middle = placedIn(frame, left + ((index % columns) + 0.5) * wide, bottom + (Math.floor(index / columns) + 0.5) * high, (back + front) / 2);
    for (const side of [-1, 1]) kit.add(material, diagonal, middle.clone().multiply(new Matrix4().makeRotationZ(side * Math.atan2(high, wide))));
  }
}
