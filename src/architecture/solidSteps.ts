import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame } from "./parts";
import type { RailPoint } from "./pipeRail";

export type SolidSteps = Readonly<{ foot: RailPoint; head: RailPoint; wide: number; risers: number; deep: number; material: FacadeMaterial }>;
const JOINT = { high: 0.02, out: 0.006, material: "darkRoof" } as const satisfies Readonly<{ high: number; out: number; material: FacadeMaterial }>;
const SHORT = 0.02;

export function addSolidSteps(kit: Kit, { foot, head, wide, risers, deep, material }: SolidSteps): void {
  const run = Math.hypot(head.x - foot.x, head.z - foot.z);
  const [upX, upZ] = [(head.x - foot.x) / run, (head.z - foot.z) / run];
  const side = (reach: number) => ({ x: head.x + upZ * reach, z: head.z - upX * reach });
  const frame = facadeFrame(side(-wide / 2), side(wide / 2));
  const [rise, going] = [(head.y - foot.y) / risers, run / (risers - 1)];
  const across = { x: wide / 2, width: wide };
  for (let step = 1; step < risers; step++) {
    const top = foot.y + step * rise;
    const front = run - (step - 1) * going;
    addBox(kit, frame, material, { ...across, bottom: top - deep, top, back: front - going, front });
    addBox(kit, frame, JOINT.material, { x: across.x, width: wide - SHORT, bottom: top - rise, top: top - rise + JOINT.high, back: front - SHORT, front: front + JOINT.out });
  }
}
