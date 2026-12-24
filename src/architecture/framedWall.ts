import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { addPlainWall } from "./parapetBlock";
import type { FacadeFrame } from "./parts";

export type FramedLook = Readonly<{ wall: FacadeMaterial; frame: FacadeMaterial; sash: FacadeMaterial }>;
export type FramedWall = Readonly<{ foot: number; base: number; storey: number; storeys: number; bays: number; look: FramedLook; isBlank: boolean }>;

const COLUMN = { width: 0.5, front: 0.3 } as const;
const BEAM = { share: 0.255, front: 0.22 } as const;
const SILL_SHARE = 0.34;
const BAND = { panes: 10, border: 0.09, mullion: 0.09, front: 0.1 } as const;
const VEILED_EVERY = 3;

export function addFramedWall(kit: Kit, frame: FacadeFrame, { foot, base, storey, storeys, bays, look, isBlank }: FramedWall): void {
  const top = base + storeys * storey;
  const bay = frame.width / bays;
  addPlainWall(kit, frame, { bottom: foot, top, material: look.wall });
  for (let edge = 0; edge <= bays; edge++) {
    const [left, right] = [edge === 0 ? -COLUMN.front : edge * bay - COLUMN.width / 2, edge === bays ? frame.width + COLUMN.front : edge * bay + COLUMN.width / 2];
    const inner = [edge === 0 ? COLUMN.width : right, edge === bays ? frame.width - COLUMN.width : left] as const;
    const [from, to] = [edge === bays ? inner[1] : left, edge === 0 ? inner[0] : right];
    addBox(kit, frame, look.frame, { x: (from + to) / 2, bottom: foot, top, width: to - from, back: 0, front: COLUMN.front });
  }
  for (let level = 0; level <= storeys; level++) {
    const head = base + level * storey;
    addBox(kit, frame, look.frame, { x: frame.width / 2, bottom: head - storey * BEAM.share, top: head, width: frame.width, back: 0, front: BEAM.front });
  }
  if (isBlank) return;
  for (let level = 0; level < storeys; level++) for (let index = 0; index < bays; index++) {
    const floor = base + level * storey;
    addWindowBand(kit, frame, look.sash, { left: index * bay + COLUMN.width / 2, right: (index + 1) * bay - COLUMN.width / 2, bottom: floor + storey * SILL_SHARE, top: floor + storey * (1 - BEAM.share), veil: level * 5 + index * 7 });
  }
}

type WindowBand = Readonly<{ left: number; right: number; bottom: number; top: number; veil: number }>;

function addWindowBand(kit: Kit, frame: FacadeFrame, sash: FacadeMaterial, { left, right, bottom, top, veil }: WindowBand): void {
  const [middle, width, pane] = [(left + right) / 2, right - left, (right - left) / BAND.panes];
  addBox(kit, frame, "curtainGlass", { x: middle, bottom, top, width, back: 0, front: 0.04 });
  for (const [low, high] of [[bottom, bottom + BAND.border], [top - BAND.border, top]] as const) addBox(kit, frame, sash, { x: middle, bottom: low, top: high, width, back: 0, front: BAND.front });
  for (let index = 0; index <= BAND.panes; index++) {
    const thick = index === BAND.panes / 2 ? BAND.mullion * 2 : BAND.mullion;
    addBox(kit, frame, sash, { x: Math.min(right - thick / 2, Math.max(left + thick / 2, left + index * pane)), bottom, top, width: thick, back: 0, front: BAND.front });
  }
  for (let index = 0; index < BAND.panes; index++) if ((index * index + veil) % VEILED_EVERY === 0) {
    addBox(kit, frame, "greyCurtain", { x: left + (index + 0.5) * pane, bottom: bottom + BAND.border, top: top - BAND.border, width: pane - BAND.mullion, back: 0.04, front: 0.05 });
  }
}
