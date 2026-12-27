import { ExtrudeGeometry, Shape } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";
import { halfRing } from "./romanesque";

export type BrickArch = Readonly<{ x: number; springing: number; radius: number; course: number; brick: FacadeMaterial; mortar: FacadeMaterial }>;
const BRICK_PITCH = 0.085;
const JOINT_SHARE = 0.16;
const PROUD = { mortar: 0.012, brick: 0.022 } as const;

export function addBrickArch(kit: Kit, frame: FacadeFrame, { x, springing, radius, course, brick, mortar }: BrickArch): void {
  const outer = radius + course;
  const count = Math.round((Math.PI * (radius + course / 2)) / BRICK_PITCH);
  const turn = Math.PI / count;
  kit.add(mortar, halfRing(radius, outer, PROUD.mortar), placedIn(frame, x, springing, 0));
  for (let index = 0; index < count; index++) {
    const [from, to] = [(index + JOINT_SHARE / 2) * turn, (index + 1 - JOINT_SHARE / 2) * turn];
    const wedge = new Shape()
      .moveTo(radius * Math.cos(from), radius * Math.sin(from)).lineTo(outer * Math.cos(from), outer * Math.sin(from))
      .lineTo(outer * Math.cos(to), outer * Math.sin(to)).lineTo(radius * Math.cos(to), radius * Math.sin(to)).lineTo(radius * Math.cos(from), radius * Math.sin(from));
    kit.add(brick, new ExtrudeGeometry(wedge, { depth: PROUD.brick, bevelEnabled: false }), placedIn(frame, x, springing, 0));
  }
}
