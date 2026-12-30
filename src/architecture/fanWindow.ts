import { ExtrudeGeometry, Shape } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";
import { halfRing } from "./romanesque";

export type FanWindow = Readonly<{ x: number; bottom: number; radius: number; ring: number; out: number; trim: FacadeMaterial; fill: FacadeMaterial; spokes: number; bar?: number }>;
const FILL_OUT = 0.02;
const BAR = 0.025;

export function addFanWindow(kit: Kit, frame: FacadeFrame, { x, bottom, radius, ring, out, trim, fill, spokes, bar = BAR }: FanWindow): void {
  const placed = placedIn(frame, x, bottom, 0);
  const pane = new Shape().moveTo(-radius, 0).lineTo(radius, 0).absarc(0, 0, radius, 0, Math.PI, false);
  kit.add(fill, new ExtrudeGeometry(pane, { depth: FILL_OUT, bevelEnabled: false }), placed);
  kit.add(trim, halfRing(radius, radius + ring, out), placed);
  for (let spoke = 1; spoke <= spokes; spoke++) {
    const turn = (spoke / (spokes + 1)) * Math.PI;
    const [acrossX, acrossY] = [(-Math.sin(turn) * bar) / 2, (Math.cos(turn) * bar) / 2];
    const [tipX, tipY] = [Math.cos(turn) * radius, Math.sin(turn) * radius];
    const wedge = new Shape().moveTo(-acrossX, -acrossY).lineTo(tipX - acrossX, tipY - acrossY).lineTo(tipX + acrossX, tipY + acrossY).lineTo(acrossX, acrossY);
    kit.add(trim, new ExtrudeGeometry(wedge, { depth: (out + FILL_OUT) / 2, bevelEnabled: false }), placed);
  }
}
