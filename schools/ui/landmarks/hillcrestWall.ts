import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, WindowRow } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { LowArch } from "../../../src/architecture/lowArch";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addWindowCooler } from "../../../src/architecture/windowCooler";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import { HALL_FOOT } from "./hillcrestPlan";

export type BayKind = "pair" | "single" | "stone" | "triple";
export type Bay = Readonly<{ x: number; kind: BayKind }>;
export type LowerFloor = Readonly<{ belt: number; windows?: readonly WindowSpot[]; arches?: readonly LowArch[]; stoneFrom?: number; stoneTo?: number }>;
export type HallWall = Readonly<{ bays?: readonly Bay[]; rows?: readonly WindowRow[]; lower?: LowerFloor }>;
export type HallMass = Readonly<{ outline: readonly PlanPoint[]; top: number; foot?: number; walls: Readonly<Record<number, HallWall>>; openWalls?: readonly number[] }>;

export const BRICK: FacadeMaterial = "redBrick";
export const STONE: FacadeMaterial = "precast";
export const WHITE: FacadeMaterial = "paleMetal";
const HIGH = 1.75;
export const ROW = { sixth: { sill: 17.4, height: HIGH }, fifth: { sill: 14.7, height: HIGH }, fourth: { sill: 12, height: HIGH }, third: { sill: 9.4, height: HIGH }, second: { sill: 6.8, height: HIGH }, first: { sill: 4.15, height: HIGH }, ground: { sill: 1.5, height: HIGH } } as const satisfies Readonly<Record<string, WindowRow>>;
export const WING_ROWS = [ROW.fourth, ROW.third, ROW.second] as const;
const SASH = { width: 0.92, apart: 1.06, single: 1.05 } as const;
const STONE_BAY = { width: 2.5, front: 0.3, margin: 0.28, bar: 0.16 } as const;
const BELT = { high: 0.24, front: 0.08 } as const;
const PARAPET_DROP = 0.6;
const COURSE_BELOW_TOP = 0.95;

export const baysOf = (kind: BayKind, first: number, count: number, pitch = 0): readonly Bay[] => Array.from({ length: count }, (_, index) => ({ x: first + index * pitch, kind }));

export function windowsOf({ x, kind }: Bay, { sill, height }: WindowRow): readonly WindowSpot[] {
  const spot = (aside: number, width: number): WindowSpot => ({ opening: { x: x + aside, bottom: sill, width, height }, panes: [2, 2] });
  switch (kind) {
    case "single": return [spot(0, SASH.single)];
    case "pair": return [-0.5, 0.5].map((side) => spot(side * SASH.apart, SASH.width));
    case "triple": return [-1, 0, 1].map((side) => spot(side * SASH.apart, SASH.width));
    case "stone": return [];
  }
}

export const partOf = (frame: FacadeFrame, from: number, to: number): FacadeFrame => ({ matrix: placedIn(frame, from, 0, 0), width: to - from });

export function addHallMass(kit: Kit, { outline, top, foot = HALL_FOOT, walls, openWalls = [] }: HallMass): void {
  outline.forEach((from, index) => {
    const frame = facadeFrame(from, outline[(index + 1) % outline.length] ?? from);
    if (!openWalls.includes(index)) addHallWall(kit, frame, { foot, top, wall: walls[index] ?? {} });
    addBox(kit, frame, STONE, { x: frame.width / 2, bottom: top - COURSE_BELOW_TOP - 0.12, top: top - COURSE_BELOW_TOP, width: frame.width, back: 0, front: 0.05 });
  });
  addFlatTop(kit, { outline, top, drop: PARAPET_DROP, wall: BRICK, trim: STONE });
}

function addHallWall(kit: Kit, frame: FacadeFrame, { foot, top, wall: { bays = [], rows = WING_ROWS, lower } }: Readonly<{ foot: number; top: number; wall: HallWall }>): void {
  const bottom = lower?.belt ?? foot;
  addWindowedWall(kit, frame, { foot: bottom, top, wall: BRICK, trim: WHITE, windows: bays.flatMap((bay) => rows.flatMap((row) => windowsOf(bay, row))) });
  for (const { x } of bays.filter(({ kind }) => kind === "pair")) for (const { sill } of rows) addWindowCooler(kit, frame, { x: x + SASH.apart / 2, sill, panel: SASH.width - 0.1, frameMaterial: WHITE });
  for (const { x } of bays.filter(({ kind }) => kind === "stone")) addStoneBay(kit, frame, { x, bottom, top, rows });
  if (lower !== undefined) addLowerFloor(kit, frame, { foot, lower });
}

function addLowerFloor(kit: Kit, frame: FacadeFrame, { foot, lower: { belt, windows = [], arches, stoneFrom = 0, stoneTo = 0 } }: Readonly<{ foot: number; lower: LowerFloor }>): void {
  addBox(kit, frame, STONE, { x: frame.width / 2, bottom: belt - BELT.high / 2, top: belt + BELT.high / 2, width: frame.width, back: 0, front: BELT.front });
  if (arches !== undefined) {
    addLowArchWall(kit, frame, { bottom: foot, top: belt, depth: 0.35, wall: BRICK, trim: STONE, arches });
    return;
  }
  for (const [from, to, wall] of [[0, stoneFrom, BRICK], [stoneFrom, stoneTo, STONE], [stoneTo, frame.width, BRICK]] as const) {
    if (to <= from) continue;
    const own = windows.filter(({ opening: { x } }) => x > from && x < to).map(({ opening, panes }): WindowSpot => ({ opening: { ...opening, x: opening.x - from }, panes }));
    addWindowedWall(kit, partOf(frame, from, to), { foot, top: belt, wall, trim: WHITE, windows: own });
  }
}

function addStoneBay(kit: Kit, frame: FacadeFrame, { x, bottom, top, rows }: Readonly<{ x: number; bottom: number; top: number; rows: readonly WindowRow[] }>): void {
  const { width, front, margin, bar } = STONE_BAY;
  const levels = rows.toSorted((a, b) => a.sill - b.sill);
  const edges = [bottom, ...levels.flatMap(({ sill, height }) => [sill, sill + height]), top + 0.12];
  for (let index = 0; index < edges.length; index += 2) addBox(kit, frame, STONE, { x, bottom: edges[index] ?? bottom, top: edges[index + 1] ?? top, width, back: 0, front });
  for (const { sill, height } of levels) {
    addBox(kit, frame, "glass", { x, bottom: sill, top: sill + height, width: width - 0.1, back: 0.02, front: 0.06 });
    for (const side of [-1, 1]) {
      addBox(kit, frame, STONE, { x: x + side * (width - margin) / 2, bottom: sill, top: sill + height, width: margin, back: 0, front });
      addBox(kit, frame, STONE, { x: x + side * (width - 2 * margin) / 6, bottom: sill, top: sill + height, width: bar, back: 0.02, front: front - 0.05 });
    }
    addBox(kit, frame, WHITE, { x, bottom: sill + height / 2 - 0.04, top: sill + height / 2 + 0.04, width: width - margin, back: 0.06, front: 0.11 });
  }
}
