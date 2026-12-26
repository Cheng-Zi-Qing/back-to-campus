import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import type { FacadeFrame } from "./parts";

export type SplayedWindow = Readonly<{
  x: number; width: number; bottom: number; top: number; sides: number; above: number; below: number;
  glassAt: number; rimAt: number; concrete: FacadeMaterial; bars: FacadeMaterial; glass?: FacadeMaterial;
}>;
type Edges = Readonly<{ left: number; right: number; low: number; high: number; out: number }>;
type Corner = readonly [number, number, number];
const RIM = 0.06;
const BAR = { wide: 0.05, deep: 0.03 } as const;

export function addSplayedWindow(kit: Kit, frame: FacadeFrame, spec: SplayedWindow): void {
  const { x, width, bottom, top, sides, above, below, glassAt, rimAt, concrete } = spec;
  const pane: Edges = { left: x - width / 2, right: x + width / 2, low: bottom, high: top, out: glassAt };
  const box: Edges = { left: pane.left - sides, right: pane.right + sides, low: bottom - below, high: top + above, out: 0 };
  const rim: Edges = { ...box, out: rimAt };
  const mouth: Edges = { left: rim.left + RIM, right: rim.right - RIM, low: rim.low + RIM, high: rim.high - RIM, out: rimAt };
  kit.add(concrete, quadsGeometry([[box, rim], [rim, mouth], [mouth, pane]].flatMap(([from, to]) => (from && to ? collar(from, to) : []))), frame.matrix);
  addPane(kit, frame, spec);
}

function addPane(kit: Kit, frame: FacadeFrame, { x, width, bottom, top, glassAt, bars, glass = "curtainGlass" }: SplayedWindow): void {
  const depth = { back: glassAt - 0.002, front: glassAt + BAR.deep } as const;
  addBox(kit, frame, glass, { x, width, bottom, top, back: glassAt - 0.02, front: glassAt });
  for (const side of [-1, 1]) addBox(kit, frame, bars, { x: x + (side * (width - BAR.wide)) / 2, width: BAR.wide, bottom, top, ...depth });
  for (const low of [bottom, top - BAR.wide]) addBox(kit, frame, bars, { x, width: width - 2 * BAR.wide, bottom: low, top: low + BAR.wide, ...depth });
}

function collar(from: Edges, to: Edges): readonly (readonly [Corner, Corner, Corner, Corner])[] {
  const cornersOf = ({ left, right, low, high, out }: Edges): readonly [Corner, Corner, Corner, Corner] => [[left, low, out], [right, low, out], [right, high, out], [left, high, out]];
  const [a, b, c, d] = cornersOf(from);
  const [e, f, g, h] = cornersOf(to);
  return [[a, b, f, e], [b, c, g, f], [c, d, h, g], [d, a, e, h]];
}
