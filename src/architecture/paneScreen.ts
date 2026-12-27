import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn, quadsGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

type Row = Readonly<{ bottom: number; top: number }>;
export type ScreenRows = Readonly<{
  bays: number; rows: readonly Row[]; glass: FacadeMaterial; post: FacadeMaterial; postDepth: number;
  gap?: Readonly<{ from: number; to: number; above: number }>;
}>;
const JOINT = { gap: 0.03, bar: 0.05, out: 0.03, post: 0.08 } as const;

export function addScreenRows(kit: Kit, frame: FacadeFrame, { bays, rows, glass, post, postDepth, gap }: ScreenRows): void {
  const bay = frame.width / bays;
  const isCovered = (x: number, { bottom }: Row): boolean => gap !== undefined && x > gap.from && x < gap.to && bottom >= gap.above;
  const panes = rows.flatMap((row) => Array.from({ length: bays }, (_, index) => ({ left: index * bay, row })).filter(({ left }) => !isCovered(left + bay / 2, row)));
  kit.add(glass, quadsGeometry(panes.map(({ left, row: { bottom, top } }) => {
    const [from, to] = [left + JOINT.gap, left + bay - JOINT.gap];
    return [[from, bottom + JOINT.gap, 0], [to, bottom + JOINT.gap, 0], [to, top - JOINT.gap, 0], [from, top - JOINT.gap, 0]] as const;
  })), placedIn(frame, 0, 0, 0));
  for (let index = 0; index < bays; index++) {
    const left = index * bay;
    const heights = new Set(panes.filter((pane) => pane.left === left).flatMap(({ row: { bottom, top } }) => [bottom, top]));
    for (const height of heights) addBox(kit, frame, post, { x: left + bay / 2, bottom: height - JOINT.bar / 2, top: height + JOINT.bar / 2, width: bay - JOINT.post, back: -postDepth / 2, front: -JOINT.out });
  }
  for (let index = 0; index <= bays; index++) {
    const x = index * bay;
    const shown = rows.filter((row) => !isCovered(x, row));
    const [bottom, top] = [Math.min(...shown.map((row) => row.bottom)), Math.max(...shown.map((row) => row.top))];
    addBox(kit, frame, post, { x, bottom, top, width: JOINT.post, back: -postDepth, front: -JOINT.out });
  }
}
