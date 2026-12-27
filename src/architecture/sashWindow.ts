import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import type { FacadeFrame, Opening } from "./parts";

export type WoodenWindow = Readonly<{ opening: Opening; columns: number; frame: FacadeMaterial; sill: FacadeMaterial }>;
type Leaf = Readonly<{ left: number; right: number; bottom: number; top: number }>;
type Panes = Readonly<{ columns: number; rows: number; back: number; frame: FacadeMaterial }>;

export const SASH_REVEAL = 0.16;
const CASING = { wide: 0.08, front: -0.04 } as const;
const STILE = 0.055;
const BAR = 0.024;
const DEEP = { stile: 0.035, bar: 0.022 } as const;
const SASH_BACK = { lower: -0.15, upper: -0.11 } as const;
const PANE_ROWS = 2;
const SILL = { high: 0.13, past: 0.1, front: 0.07 } as const;
const TRIPLE = { side: 0.21, post: 0.09, transom: 0.2, middleRows: 4 } as const;

function addLeaf(kit: Kit, wall: FacadeFrame, { left, right, bottom, top }: Leaf, { columns, rows, back, frame }: Panes): void {
  const [x, width] = [(left + right) / 2, right - left];
  addBox(kit, wall, "glass", { x, bottom, top, width, back: back - 0.02, front: back });
  for (const side of [left + STILE / 2, right - STILE / 2]) addBox(kit, wall, frame, { x: side, bottom, top, width: STILE, back, front: back + DEEP.stile });
  for (const level of [bottom + STILE / 2, top - STILE / 2]) addBox(kit, wall, frame, { x, bottom: level - STILE / 2, top: level + STILE / 2, width: width - 2 * STILE, back, front: back + DEEP.stile });
  for (let column = 1; column < columns; column++) addBox(kit, wall, frame, { x: left + (width * column) / columns, bottom: bottom + STILE, top: top - STILE, width: BAR, back, front: back + DEEP.bar });
  for (let row = 1; row < rows; row++) {
    const level = bottom + ((top - bottom) * row) / rows;
    addBox(kit, wall, frame, { x, bottom: level - BAR / 2, top: level + BAR / 2, width: width - 2 * STILE, back, front: back + DEEP.bar - 0.004 });
  }
}

function addSashes(kit: Kit, wall: FacadeFrame, { left, right, bottom, top }: Leaf, { columns, frame }: Pick<Panes, "columns" | "frame">): void {
  const middle = (bottom + top) / 2;
  addLeaf(kit, wall, { left, right, bottom, top: middle + STILE / 2 }, { columns, rows: PANE_ROWS, back: SASH_BACK.lower, frame });
  addLeaf(kit, wall, { left, right, bottom: middle - STILE / 2, top }, { columns, rows: PANE_ROWS, back: SASH_BACK.upper, frame });
}

function addCasing(kit: Kit, wall: FacadeFrame, { opening: { x, bottom, width, height }, frame, sill }: WoodenWindow): Leaf {
  const top = bottom + height;
  for (const side of [-1, 1]) addBox(kit, wall, frame, { x: x + side * (width - CASING.wide) / 2, bottom, top, width: CASING.wide, back: -SASH_REVEAL, front: CASING.front });
  for (const level of [bottom, top - CASING.wide]) addBox(kit, wall, frame, { x, bottom: level, top: level + CASING.wide, width: width - 2 * CASING.wide, back: -SASH_REVEAL, front: CASING.front });
  addBox(kit, wall, sill, { x, bottom: bottom - SILL.high, top: bottom, width: width + 2 * SILL.past, back: -SASH_REVEAL, front: SILL.front });
  return { left: x - width / 2 + CASING.wide, right: x + width / 2 - CASING.wide, bottom: bottom + CASING.wide, top: top - CASING.wide };
}

export function addSashWindow(kit: Kit, wall: FacadeFrame, window: WoodenWindow): void {
  addSashes(kit, wall, addCasing(kit, wall, window), window);
}

export function addTripleWindow(kit: Kit, wall: FacadeFrame, window: WoodenWindow & Readonly<{ hasTransom?: boolean }>): void {
  const { frame, columns, hasTransom = true } = window;
  const { left, right, bottom, top } = addCasing(kit, wall, window);
  const width = right - left;
  const [side, post] = [width * TRIPLE.side, width * TRIPLE.post];
  const middle: Leaf = { left: left + side + post, right: right - side - post, bottom, top };
  addSashes(kit, wall, { left, right: left + side, bottom, top }, { columns: 2, frame });
  addSashes(kit, wall, { left: right - side, right, bottom, top }, { columns: 2, frame });
  for (const x of [left + side + post / 2, right - side - post / 2]) addBox(kit, wall, frame, { x, bottom, top, width: post, back: -SASH_REVEAL, front: CASING.front - 0.01 });
  if (!hasTransom) {
    addSashes(kit, wall, middle, { columns, frame });
    return;
  }
  const head = top - (top - bottom) * TRIPLE.transom;
  const center = (middle.left + middle.right) / 2;
  addLeaf(kit, wall, { ...middle, bottom: head + STILE }, { columns, rows: 1, back: SASH_BACK.lower, frame });
  addBox(kit, wall, frame, { x: center, bottom: head, top: head + STILE, width: middle.right - middle.left, back: -SASH_REVEAL, front: CASING.front - 0.02 });
  for (const half of [{ left: middle.left, right: center }, { left: center, right: middle.right }]) addLeaf(kit, wall, { ...half, bottom, top: head }, { columns: columns / 2, rows: TRIPLE.middleRows, back: SASH_BACK.lower, frame });
}
