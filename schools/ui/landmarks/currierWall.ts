import { addModillionCornice, addQuoins } from "../../../src/architecture/classicalParts";
import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { LowArch } from "../../../src/architecture/lowArch";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addDormer } from "../../../src/architecture/pitchedRoof";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import { FOOT, GROUND_ROW, LEVEL, MATERIAL, UPPER_ROWS, WALL_TOP } from "./currierPlan";

export type Corner = "start" | "end";
export type Bay = Readonly<{ x: number; width: number }>;
export type DressedWall = Readonly<{ bays: readonly Bay[]; arches: readonly LowArch[]; corners: readonly Corner[] }>;
const { brick, stone, white, roof } = MATERIAL;
const WINDOW = { width: 1.3, pitch: 2.95, margin: 1.6 } as const;
export const QUOINS = { bottom: 4.9, top: 17.2, pitch: 0.62, high: 0.36, width: 0.85, out: 0.05, stone } as const;
const ARCH = { width: 1.3, sill: GROUND_ROW.sill, springing: 7.15, rise: 0.65, panes: [1, 2], crown: "round" } as const;
const BELT = { bottom: 4.75, top: 5.4 } as const;
const COOLER = { panel: 0.62, wide: 0.72, high: 0.36, out: 0.3 } as const;

export const evenBays = (length: number): readonly Bay[] => spreadBays({ from: 0, to: length, count: Math.max(1, Math.floor((length - 2 * WINDOW.margin) / WINDOW.pitch) + 1), pitch: WINDOW.pitch, widths: [WINDOW.width] });

export function spreadBays({ from, to, count, pitch = (to - from) / count, widths }: Readonly<{ from: number; to: number; count: number; pitch?: number; widths: readonly number[] }>): readonly Bay[] {
  return Array.from({ length: count }, (_, index) => ({ x: (from + to) / 2 + (index - (count - 1) / 2) * pitch, width: widths[index % widths.length] ?? WINDOW.width }));
}

export const archAt = (x: number, width: number = ARCH.width): LowArch => ({ ...ARCH, x, width, rise: width / 2 });

export function addDressedWall(kit: Kit, frame: FacadeFrame, { bays, arches, corners }: DressedWall): void {
  const middle = frame.width / 2;
  addLowArchWall(kit, frame, { bottom: FOOT, top: LEVEL.string, depth: 0.35, wall: brick, trim: white, arches });
  const windows = bays.flatMap(({ x, width }) => UPPER_ROWS.map(({ sill, height }): WindowSpot => ({ opening: { x, bottom: sill, width, height }, panes: [width > WINDOW.width ? 2 : 1, 2] })));
  addWindowedWall(kit, frame, { foot: LEVEL.string, top: WALL_TOP, wall: brick, trim: white, windows });
  addBox(kit, frame, stone, { x: middle, bottom: LEVEL.string, top: LEVEL.string + 0.34, width: frame.width, back: 0, front: 0.07 });
  addBox(kit, frame, stone, { x: middle, bottom: LEVEL.band, top: LEVEL.band + 0.3, width: frame.width, back: 0, front: 0.07 });
  for (const [from, to] of beltRuns(frame.width, arches)) addBox(kit, frame, stone, { x: (from + to) / 2, bottom: BELT.bottom, top: BELT.top, width: to - from, back: 0, front: 0.06 });
  addModillionCornice(kit, frame, { eaves: WALL_TOP, stone: white });
  bays.forEach((bay, index) => {
    addKeystones(kit, frame, bay);
    if (index % 3 !== 0) addCoolers(kit, frame, bay);
  });
  for (const { x, springing, rise } of arches.filter(({ trim }) => trim === undefined)) addBox(kit, frame, stone, { x, bottom: springing + rise + 0.1, top: springing + rise + 0.55, width: 0.26, back: 0, front: 0.1 });
  for (const corner of corners) addQuoins(kit, frame, { ...QUOINS, corner });
}

export function beltRuns(length: number, arches: readonly LowArch[]): readonly (readonly [from: number, to: number])[] {
  const gaps = arches.filter(({ sill, springing }) => sill < BELT.top && springing > BELT.top).map(({ x, width }) => [x - width / 2, x + width / 2] as const).toSorted(([a], [b]) => a - b);
  const starts = [0, ...gaps.map(([, end]) => end)];
  return starts.map((from, index) => [from, gaps[index]?.[0] ?? length] as const);
}

function addKeystones(kit: Kit, frame: FacadeFrame, { x, width }: Bay): void {
  const [, second] = UPPER_ROWS;
  const bottom = second.sill + second.height + 0.15;
  addBox(kit, frame, stone, { x, bottom, top: bottom + 0.5, width: 0.32, back: 0, front: 0.09 });
  for (const side of [-1, 1]) addBox(kit, frame, stone, { x: x + side * (width / 2 + 0.09), bottom, top: bottom + 0.38, width: 0.22, back: 0, front: 0.06 });
}

function addCoolers(kit: Kit, frame: FacadeFrame, { x: middle, width }: Bay): void {
  const isWide = width > WINDOW.width;
  const x = isWide ? middle + width / 4 : middle;
  const panel = (isWide ? width / 2 : width) - 0.1;
  for (const { sill } of UPPER_ROWS) {
    addBox(kit, frame, white, { x, bottom: sill, top: sill + COOLER.panel, width: panel, back: -0.24, front: -0.16 });
    addBox(kit, frame, "lightMetal", { x, bottom: sill + 0.14, top: sill + 0.14 + COOLER.high, width: COOLER.wide, back: -0.2, front: COOLER.out });
  }
}

const DORMER = { half: 0.85, face: 1, back: 5.6, foot: 18.4, top: 20.3, peak: 21.2 } as const;

export function addDormerRow(kit: Kit, { x: [west, east], z: [north, south] }: Plot, { side, spots }: Readonly<{ side: Side; spots: readonly number[] }>): void {
  const { half, face, back, foot, top, peak } = DORMER;
  for (const spot of spots) {
    const along = [spot - half, spot + half] as const;
    const plots: Readonly<Record<Side, Plot>> = {
      south: { x: along, z: [south - back, south - face] },
      north: { x: along, z: [north + face, north + back] },
      east: { x: [east - back, east - face], z: along },
      west: { x: [west + face, west + back], z: along },
    };
    addDormer(kit, { plot: plots[side], side, foot, top, peak, roof, front: white });
  }
}
