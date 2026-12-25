import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { wallGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

export type Cooler = Readonly<{ side: "left" | "right"; at: "top" | "bottom" }>;
export type DormWindow = Readonly<{ x: number; sill: number; width: number; height: number; panes: readonly [columns: number, rows: number]; cooler?: Cooler }>;
export type DormWall = Readonly<{ foot: number; top: number; wall: FacadeMaterial; windows: readonly DormWindow[] }>;

const REVEAL = 0.12;
const FRAME = { edge: 0.11, middle: 0.09, bar: 0.06, deep: 0.05 } as const;
const SILL = { high: 0.07, past: 0.05, front: 0.05 } as const;
const COOLER = { wide: 0.72, high: 0.42, out: 0.3, inset: 0.06, grille: 0.025 } as const;

export function addDormWall(kit: Kit, frame: FacadeFrame, { foot, top, wall, windows }: DormWall): void {
  const openings = windows.map(({ x, sill, width, height }) => ({ x, bottom: sill, width, height }));
  kit.add(wall, wallGeometry({ width: frame.width, bottom: foot, top, openings, reveal: REVEAL }), frame.matrix);
  for (const window of windows) addDormWindow(kit, frame, window);
}

function addDormWindow(kit: Kit, frame: FacadeFrame, { x, sill, width, height, panes: [columns, rows], cooler }: DormWindow): void {
  const [back, front, head] = [-REVEAL, -REVEAL + FRAME.deep, sill + height];
  addBox(kit, frame, "glass", { x, bottom: sill, top: head, width, back: back - 0.03, front: back });
  for (let column = 0; column <= columns; column++) {
    const isEdge = column === 0 || column === columns;
    const wide = isEdge ? FRAME.edge : FRAME.middle;
    const nudge = isEdge ? (column === 0 ? wide / 2 : -wide / 2) : 0;
    addBox(kit, frame, "paleMetal", { x: x - width / 2 + (width * column) / columns + nudge, bottom: sill, top: head, width: wide, back, front });
  }
  for (let row = 0; row <= rows; row++) {
    const level = Math.min(head - FRAME.bar / 2, Math.max(sill + FRAME.bar / 2, sill + (height * row) / rows));
    addBox(kit, frame, "paleMetal", { x, bottom: level - FRAME.bar / 2, top: level + FRAME.bar / 2, width, back, front });
  }
  addBox(kit, frame, "paleMetal", { x, bottom: sill - SILL.high, top: sill, width: width + 2 * SILL.past, back, front: SILL.front });
  if (cooler !== undefined) addCooler(kit, frame, { x, sill, width, height, cooler });
}

function addCooler(kit: Kit, frame: FacadeFrame, { x, sill, width, height, cooler }: Required<Pick<DormWindow, "x" | "sill" | "width" | "height" | "cooler">>): void {
  const middle = x + (cooler.side === "left" ? -1 : 1) * (width / 2 - COOLER.inset - COOLER.wide / 2);
  const bottom = cooler.at === "top" ? sill + height - COOLER.inset - COOLER.high : sill + COOLER.inset;
  addBox(kit, frame, "lightMetal", { x: middle, bottom, top: bottom + COOLER.high, width: COOLER.wide, back: -REVEAL, front: COOLER.out });
  addBox(kit, frame, "fin", { x: middle, bottom: bottom + 0.05, top: bottom + COOLER.high - 0.05, width: COOLER.wide - 0.12, back: COOLER.out, front: COOLER.out + COOLER.grille });
}
