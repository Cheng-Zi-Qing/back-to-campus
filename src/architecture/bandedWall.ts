import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { boxBetween, quadsGeometry } from "./parts";
import type { FacadeFrame, Opening, PlanPoint } from "./parts";

export type WallBand = Readonly<{ top: number; material: FacadeMaterial }>;
export type GridWindow = Readonly<{ opening: Opening; columns: number; levels?: readonly number[]; glass?: FacadeMaterial; sill?: FacadeMaterial }>;
export type CourseLines = Readonly<{ levels: readonly number[]; material: FacadeMaterial }>;
export type BandedWall = Readonly<{ foot: number; bands: readonly WallBand[]; windows: readonly GridWindow[]; frameMaterial: FacadeMaterial; lines?: CourseLines }>;
type Span = readonly [from: number, to: number];
type Corner = readonly [number, number, number];
type Quad = readonly [Corner, Corner, Corner, Corner];

const REVEAL = 0.14;
const GLASS = { back: -0.14, front: -0.11 } as const;
const BAR = { wide: 0.075, front: -0.04 } as const;
const SILL = { high: 0.12, front: 0.05, past: 0.06 } as const;
const LINE = { high: 0.05, front: 0.012 } as const;
const POST = 0.13;
const EDGE = 1e-6;

export function addBandedWall(kit: Kit, frame: FacadeFrame, { foot, bands, windows, frameMaterial, lines }: BandedWall): void {
  const openings = windows.map(({ opening }) => opening);
  bands.forEach(({ top, material }, index) => {
    const quads = bandQuads({ width: frame.width, band: [bands[index - 1]?.top ?? foot, top], openings });
    if (quads.length > 0) kit.add(material, quadsGeometry(quads), frame.matrix);
  });
  for (const window of windows) addGridWindow(kit, frame, { window, frameMaterial });
  for (const level of lines?.levels ?? []) {
    for (const [from, to] of courseSpans(frame.width, level, openings)) addBox(kit, frame, lines?.material ?? frameMaterial, { x: (from + to) / 2, bottom: level - LINE.high, top: level, width: to - from, back: 0, front: LINE.front });
  }
}

export function addGridWindow(kit: Kit, frame: FacadeFrame, { window, frameMaterial }: Readonly<{ window: GridWindow; frameMaterial: FacadeMaterial }>): void {
  const { opening: { x, bottom, width, height }, columns, levels = [], glass = "glass", sill } = window;
  const top = bottom + height;
  addBox(kit, frame, glass, { x, bottom, top, width, ...GLASS });
  for (let column = 0; column <= columns; column++) {
    addBox(kit, frame, frameMaterial, { x: x - width / 2 + BAR.wide / 2 + ((width - BAR.wide) * column) / columns, bottom, top, width: BAR.wide, back: GLASS.front, front: BAR.front });
  }
  for (const level of [bottom + BAR.wide / 2, ...levels, top - BAR.wide / 2]) {
    addBox(kit, frame, frameMaterial, { x, bottom: level - BAR.wide / 2, top: level + BAR.wide / 2, width, back: GLASS.front, front: BAR.front - 0.01 });
  }
  if (sill !== undefined) addBox(kit, frame, sill, { x, bottom: bottom - SILL.high, top: bottom, width: width + 2 * SILL.past, back: -REVEAL, front: SILL.front });
}

export function addCornerPost(kit: Kit, { corner: { x, z }, inward: [alongX, alongZ], bottom, top, material }: Readonly<{ corner: PlanPoint; inward: readonly [x: number, z: number]; bottom: number; top: number; material: FacadeMaterial }>): void {
  const [far, deep] = [x + alongX * POST, z + alongZ * POST];
  kit.add(material, boxBetween([Math.min(x, far), bottom, Math.min(z, deep)], [Math.max(x, far), top, Math.max(z, deep)]));
}

export function courseSpans(width: number, level: number, openings: readonly Opening[]): readonly Span[] {
  const cuts = openings
    .filter(({ bottom, height }) => level > bottom + EDGE && level - LINE.high < bottom + height - EDGE)
    .map(({ x, width: wide }): Span => [x - wide / 2, x + wide / 2])
    .toSorted(([a], [b]) => a - b);
  const starts = [0, ...cuts.map(([, to]) => to)];
  return starts.map((from, index): Span => [from, cuts[index]?.[0] ?? width]).filter(([from, to]) => to - from > EDGE);
}

function bandQuads({ width, band: [low, high], openings }: Readonly<{ width: number; band: Span; openings: readonly Opening[] }>): readonly Quad[] {
  const clipped = openings
    .filter(({ bottom, height }) => bottom < high && bottom + height > low)
    .map(({ x, bottom, width: wide, height }) => ({ x0: Math.max(0, x - wide / 2), x1: Math.min(width, x + wide / 2), y0: Math.max(low, bottom), y1: Math.min(high, bottom + height), hasSill: bottom >= low, hasHead: bottom + height <= high }));
  const [xs, ys] = [steps([0, width, ...clipped.flatMap(({ x0, x1 }) => [x0, x1])]), steps([low, high, ...clipped.flatMap(({ y0, y1 }) => [y0, y1])])];
  const cells = xs.flatMap(([x0, x1]) =>
    ys
      .filter(([y0, y1]) => !clipped.some((hole) => within((x0 + x1) / 2, hole.x0, hole.x1) && within((y0 + y1) / 2, hole.y0, hole.y1)))
      .map(([y0, y1]): Quad => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]),
  );
  const reveals = clipped.flatMap(({ x0, x1, y0, y1, hasSill, hasHead }): readonly Quad[] => [
    ...(x0 > EDGE ? [[[x0, y0, 0], [x0, y1, 0], [x0, y1, -REVEAL], [x0, y0, -REVEAL]] as const] : []),
    ...(x1 < width - EDGE ? [[[x1, y0, -REVEAL], [x1, y1, -REVEAL], [x1, y1, 0], [x1, y0, 0]] as const] : []),
    ...(hasSill ? [[[x0, y0, -REVEAL], [x1, y0, -REVEAL], [x1, y0, 0], [x0, y0, 0]] as const] : []),
    ...(hasHead ? [[[x0, y1, 0], [x1, y1, 0], [x1, y1, -REVEAL], [x0, y1, -REVEAL]] as const] : []),
  ]);
  return [...cells, ...reveals];
}

const within = (value: number, from: number, to: number): boolean => value > from && value < to;

function steps(values: readonly number[]): readonly Span[] {
  const sorted = values.toSorted((a, b) => a - b).filter((value, index, all) => index === 0 || value - (all[index - 1] ?? 0) > EDGE);
  return sorted.slice(1).map((to, index): Span => [sorted[index] ?? to, to]);
}
