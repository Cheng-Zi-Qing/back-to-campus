import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame } from "./parts";
import { addStrut } from "./strut";

export type FireEscape = Readonly<{ from: number; to: number; deep: number; foot: number; floors: readonly number[]; steel: FacadeMaterial; door: FacadeMaterial }>;
const [THICK, RAIL, POST] = [0.1, 1.05, 0.07];

export function addFireEscape(kit: Kit, frame: FacadeFrame, { from, to, deep, foot, floors, steel, door }: FireEscape): void {
  const middle = (from + to) / 2;
  for (const [index, floor] of floors.entries()) {
    addBox(kit, frame, steel, { x: middle, bottom: floor - THICK, top: floor, width: to - from, back: 0.05, front: deep });
    for (const share of [0.5, 1]) {
      addBox(kit, frame, steel, { x: middle, bottom: floor + RAIL * share - 0.05, top: floor + RAIL * share, width: to - from, back: deep - 0.05, front: deep });
      for (const x of [from, to]) addBox(kit, frame, steel, { x, bottom: floor + RAIL * share - 0.05, top: floor + RAIL * share, width: 0.05, back: 0.05, front: deep });
    }
    addBox(kit, frame, door, { x: middle, bottom: floor, top: floor + 2.05, width: 0.95, back: 0, front: 0.05 });
    const above = floors[index + 1];
    if (above === undefined) continue;
    const run = index % 2 === 0 ? [from + 0.6, to - 1.2] as const : [to - 0.6, from + 1.2] as const;
    for (const back of [0.75, deep - 0.15]) addStrut(kit, frame, steel, { from: [run[0], floor], to: [run[1], above], thick: 0.18, back, front: back + 0.05 });
  }
  for (const x of [from, to]) addBox(kit, frame, steel, { x, bottom: foot, top: Math.max(...floors) + RAIL, width: POST, back: deep - POST, front: deep });
}
