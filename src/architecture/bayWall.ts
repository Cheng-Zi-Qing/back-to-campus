import { addBox, addPanedWindow } from "./facade";
import type { FacadeMaterial, Kit, WindowRow } from "./facade";
import { wallGeometry } from "./parts";
import type { FacadeFrame, Opening } from "./parts";

export type Bay = Readonly<{ x: number; width: number; kind: "wide" | "narrow" | "end" }>;
export type BaySizes = Readonly<{ unit: number; wide: number; narrow: number }>;
export type Course = Readonly<{ bottom: number; top: number; out: number }>;
export type BayWall = Readonly<{
  bays: readonly Bay[];
  foot: number;
  top: number;
  rows: readonly WindowRow[];
  pilaster: Course & Readonly<{ width: number }>;
  courses: readonly Course[];
  stone: FacadeMaterial;
  frameMaterial: FacadeMaterial;
  gateways?: readonly Opening[];
}>;
type Courses = Pick<BayWall, "courses" | "stone" | "gateways">;
const PANE = 1.02;
const BLIND_PANEL = 0.12;

export function baysAlong(width: number, { unit, wide, narrow }: BaySizes): readonly Bay[] {
  const count = Math.max(1, Math.round(width / unit));
  const step = (width - narrow - 0.8) / count;
  const start = (narrow + 0.8) / 2;
  const wideWidth = Math.min(wide, step - narrow - 0.9);
  return Array.from({ length: 2 * count + 1 }, (_, index): Bay => {
    const x = start + (index * step) / 2;
    if (index % 2 === 1) return { x, width: wideWidth, kind: "wide" };
    return { x, width: narrow, kind: index === 0 || index === 2 * count ? "end" : "narrow" };
  });
}

export function addCourses(kit: Kit, frame: FacadeFrame, { courses, stone, gateways = [] }: Courses): void {
  for (const { bottom, top, out } of courses) {
    const cuts = gateways.filter((gate) => gate.bottom < top && gate.bottom + gate.height > bottom).map(({ x, width }) => [x - width / 2, x + width / 2] as const);
    const edges = [-out, ...cuts.flat(), frame.width + out];
    for (let index = 0; index < edges.length; index += 2) {
      const [left = 0, right = 0] = edges.slice(index, index + 2);
      addBox(kit, frame, stone, { x: (left + right) / 2, bottom, top, width: right - left, back: -0.02, front: out });
    }
  }
}

export function addBayWall(kit: Kit, frame: FacadeFrame, wall: BayWall): void {
  const { bays, foot, top, rows, pilaster, stone, frameMaterial, gateways = [] } = wall;
  const openingsOf = (bay: Bay): readonly Opening[] => rows.map(({ sill, height }) => ({ x: bay.x, bottom: sill, width: bay.width, height }));
  const glazed = bays.filter(({ kind }) => kind !== "end").flatMap(openingsOf);
  kit.add(stone, wallGeometry({ width: frame.width, bottom: foot, top, openings: [...glazed, ...gateways], reveal: 0.3 }), frame.matrix);
  for (const opening of glazed) {
    const panes = [Math.max(1, Math.round(opening.width / PANE)), Math.max(1, Math.round(opening.height / PANE))] as const;
    addPanedWindow(kit, frame, { opening, look: { stone, frame: frameMaterial, bay: 1, windowWidth: opening.width, rows, panes }, hasBlind: false });
  }
  for (const { x, bottom, width, height } of bays.filter(({ kind }) => kind === "end").flatMap(openingsOf)) {
    addBox(kit, frame, stone, { x, bottom, top: bottom + height, width: width * 0.7, back: 0, front: BLIND_PANEL });
  }
  bays.slice(1).forEach((bay, index) => {
    const before = bays[index] ?? bay;
    const middle = (before.x + before.width / 2 + bay.x - bay.width / 2) / 2;
    addBox(kit, frame, stone, { x: middle, bottom: pilaster.bottom, top: pilaster.top, width: pilaster.width, back: -0.02, front: pilaster.out });
  });
  addCourses(kit, frame, wall);
}
