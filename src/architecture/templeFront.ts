import { CylinderGeometry, ExtrudeGeometry, Shape } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type TempleFront = Readonly<{ x: number; width: number; floor: number; capital: number; eaves: number; peak: number; back: number; front: number; columnsAt: readonly number[]; radius: number; stone: FacadeMaterial; roof: FacadeMaterial }>;
const RAKE = { thick: 0.32, out: 0.28 } as const;

export function addTempleFront(kit: Kit, frame: FacadeFrame, { x, width, floor, capital, eaves, peak, back, front, columnsAt, radius, stone, roof }: TempleFront): void {
  for (const offset of columnsAt) {
    const at = (level: number) => placedIn(frame, x + offset, level, front - radius - 0.15);
    kit.add(stone, new CylinderGeometry(radius * 0.86, radius, capital - floor, 14), at((floor + capital) / 2));
    for (const [bottom, top] of [[floor, floor + 0.2], [capital - 0.22, capital]] as const) kit.add(stone, new CylinderGeometry(radius * 1.25, radius * 1.25, top - bottom, 14), at((bottom + top) / 2));
  }
  addBox(kit, frame, stone, { x, bottom: capital, top: eaves - 0.25, width, back, front });
  addBox(kit, frame, stone, { x, bottom: eaves - 0.25, top: eaves, width: width + 2 * RAKE.out, back, front: front + RAKE.out });
  const half = width / 2;
  const gable = new Shape().moveTo(-half, eaves).lineTo(half, eaves).lineTo(0, peak - RAKE.thick).lineTo(-half, eaves);
  kit.add(stone, new ExtrudeGeometry(gable, { depth: front - back - 0.15, bevelEnabled: false }), placedIn(frame, x, 0, back));
  const reach = half + RAKE.out;
  const rake = (raised: number, thick: number): Shape => new Shape().moveTo(-reach, eaves + raised).lineTo(0, peak + raised).lineTo(reach, eaves + raised).lineTo(reach, eaves + raised - thick).lineTo(0, peak + raised - thick).lineTo(-reach, eaves + raised - thick).lineTo(-reach, eaves + raised);
  kit.add(stone, new ExtrudeGeometry(rake(0.1, RAKE.thick), { depth: front - back + RAKE.out, bevelEnabled: false }), placedIn(frame, x, 0, back));
  kit.add(roof, new ExtrudeGeometry(rake(0.15, 0.05), { depth: front - back + RAKE.out - 0.1, bevelEnabled: false }), placedIn(frame, x, 0, back));
}
