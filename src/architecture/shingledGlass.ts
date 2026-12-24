import type { FacadeMaterial, Kit } from "./facade";
import { addBox } from "./facade";
import { facadeFrame, placedIn, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type GlassCorner = PlanPoint & Readonly<{ top: number }>;
export type ShingledGlass = Readonly<{ from: GlassCorner; to: GlassCorner; bottom: number; rows: number; panes: readonly FacadeMaterial[]; lean: number; trim: FacadeMaterial }>;
type Pane = Readonly<{ left: number; right: number; lowLeft: number; lowRight: number; highLeft: number; highRight: number }>;

const POST = 0.08;

export function paneGrid({ width, bottom, rows, columns, tops }: Readonly<{ width: number; bottom: number; rows: number; columns: number; tops: readonly [atLeft: number, atRight: number] }>): readonly Pane[] {
  const topAt = (x: number): number => tops[0] + ((tops[1] - tops[0]) * x) / width;
  const levelAt = (x: number, row: number): number => bottom + ((topAt(x) - bottom) * row) / rows;
  return Array.from({ length: columns * rows }, (_, index) => {
    const [column, row] = [Math.floor(index / rows), index % rows];
    const [left, right] = [(column * width) / columns, ((column + 1) * width) / columns];
    return { left, right, lowLeft: levelAt(left, row), lowRight: levelAt(right, row), highLeft: levelAt(left, row + 1), highRight: levelAt(right, row + 1) };
  });
}

export function addShingledGlass(kit: Kit, { from, to, bottom, rows, panes, lean, trim }: ShingledGlass): void {
  const frame = facadeFrame(from, to);
  const columns = panes.length;
  const grid = paneGrid({ width: frame.width, bottom, rows, columns, tops: [to.top, from.top] });
  grid.forEach(({ left, right, lowLeft, lowRight, highLeft, highRight }, index) => {
    const material = panes[columns - 1 - Math.floor(index / rows)] ?? "clearGlass";
    kit.add(material, quadsGeometry([[[left, lowLeft, lean], [right, lowRight, lean], [right, highRight, 0], [left, highLeft, 0]]]), placedIn(frame, 0, 0, 0));
    kit.add(trim, quadsGeometry([
      [[left, lowLeft - POST, lean], [right, lowRight - POST, lean], [right, lowRight, lean + 0.02], [left, lowLeft, lean + 0.02]],
      [[left, lowLeft - POST, 0], [right, lowRight - POST, 0], [right, lowRight - POST, lean], [left, lowLeft - POST, lean]],
      [[left, lowLeft, 0], [left, lowLeft, lean], [left, highLeft, 0], [left, highLeft, 0]],
      [[right, lowRight, lean], [right, lowRight, 0], [right, highRight, 0], [right, highRight, 0]],
    ]), placedIn(frame, 0, 0, 0));
    addBox(kit, frame, trim, { x: left + POST / 2, bottom: lowLeft, top: highLeft, width: POST, back: -0.06, front: 0.03 });
  });
}
