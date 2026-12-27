import { addPlane } from "./curvedBands";
import { addBox, addPanedWindow } from "./facade";
import type { FacadeMaterial, Kit, WindowRow } from "./facade";
import { requirePresent } from "../invariant";
import { facadeFrame, sweepGeometry, wallGeometry } from "./parts";
import type { FacadeFrame, Opening, PlanPoint } from "./parts";

export type WindowSpot = Readonly<{ opening: Opening; panes: readonly [columns: number, rows: number]; glass?: FacadeMaterial }>;
export type WindowedWall = Readonly<{ foot: number; top: number; windows: readonly WindowSpot[]; doorways?: readonly Opening[]; wall: FacadeMaterial; trim: FacadeMaterial; frameMaterial?: FacadeMaterial }>;
export type WindowGrid = Readonly<{ rows: readonly WindowRow[]; bay: number; width: number; panes: readonly [columns: number, rows: number] }>;
export type WindowedBlock = Readonly<{ outline: readonly PlanPoint[]; foot: number; top: number; drop: number; wall: FacadeMaterial; trim: FacadeMaterial; grid: WindowGrid; blankEdges?: readonly number[] }>;

const REVEAL = 0.28;
const SURROUND = 0.14;
const LEAST_MARGIN = 0.6;
const COPING = { high: 0.22, out: 0.08, thick: 0.45 } as const;

export function gridOf({ rows, bay, width, panes }: WindowGrid, length: number): readonly WindowSpot[] {
  const count = Math.floor((length - 2 * LEAST_MARGIN + bay - width) / bay);
  const start = (length - (count - 1) * bay) / 2;
  return rows.flatMap(({ sill, height }) => Array.from({ length: Math.max(0, count) }, (_, index): WindowSpot => ({ opening: { x: start + index * bay, bottom: sill, width, height }, panes })));
}

export function addWindowedWall(kit: Kit, frame: FacadeFrame, { foot, top, windows, doorways = [], wall, trim, frameMaterial = "sash" }: WindowedWall): void {
  kit.add(wall, wallGeometry({ width: frame.width, bottom: foot, top, openings: [...windows.map(({ opening }) => opening), ...doorways], reveal: REVEAL }), frame.matrix);
  windows.forEach(({ opening, panes, glass }, index) => {
    const { x, bottom, width, height } = opening;
    addPanedWindow(kit, frame, { opening, look: { stone: trim, frame: frameMaterial, bay: width, windowWidth: width, rows: [], panes }, hasBlind: glass === undefined && index % 3 === 1, ...(glass === undefined ? {} : { glass }) });
    addBox(kit, frame, trim, { x, bottom: bottom + height, top: bottom + height + SURROUND, width: width + 2 * SURROUND, back: -0.02, front: 0.05 });
    for (const side of [-1, 1]) addBox(kit, frame, trim, { x: x + (side * (width + SURROUND)) / 2, bottom, top: bottom + height, width: SURROUND, back: -0.02, front: 0.05 });
  });
}

export function addFlatTop(kit: Kit, { outline, top, drop, wall, trim }: Pick<WindowedBlock, "outline" | "top" | "drop" | "wall" | "trim">): void {
  const { high, out, thick } = COPING;
  kit.add(wall, sweepGeometry({ path: outline, closed: true, profile: [{ out: -thick, y: top }, { out: -thick, y: top - drop }] }));
  kit.add(trim, sweepGeometry({ path: outline, closed: true, profile: [{ out: 0, y: top - high }, { out, y: top - high }, { out, y: top }, { out: -thick - out, y: top }, { out: -thick - out, y: top - high }] }));
  addPlane(kit, { outline, height: top - drop, material: "roof", facing: "up" });
}

export function addWindowedBlock(kit: Kit, block: WindowedBlock): void {
  const { outline, foot, top, wall, trim, grid, blankEdges = [] } = block;
  outline.forEach((from, index) => {
    const frame = facadeFrame(from, requirePresent(outline[(index + 1) % outline.length], "next corner"));
    addWindowedWall(kit, frame, { foot, top, wall, trim, windows: blankEdges.includes(index) ? [] : gridOf(grid, frame.width) });
  });
  addFlatTop(kit, block);
}
