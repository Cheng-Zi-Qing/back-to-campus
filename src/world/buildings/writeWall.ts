import { shaded, tintOf, writeBox } from "./meshWriter";
import type { Corners, Frame, Tint, Writers } from "./meshWriter";
import { ALWAYS_LIT, windowUv } from "../../architecture/windowRooms";
import type { Recipe } from "./recipe";
import { writeGate } from "./writeGate";
import { writeShopDoor } from "./shopfront";
import { groovesOf, splitAtLine } from "./lowerWall";
import { outsideHoles } from "./passages";
import type { Hole } from "./passages";
import { fillsStorey } from "./wallPlan";
import type { DoorFoot, WallOpening, WallRow } from "./wallPlan";

export type WallShape = Readonly<{ frame: Frame & Readonly<{ length: number }>; bottom: number; top: number; rows: readonly WallRow[]; holes?: readonly Hole[] }>;
type Rect = Readonly<{ left: number; right: number; bottom: number; top: number }>;

const GLASS: Tint = tintOf("#1b242a");
const BLIND: Tint = tintOf("#87837a");
const SHOP_GLASS: Tint = tintOf("#222b2f");
const VOID: Tint = tintOf("#1a1a1a");
const BAR = 0.06;
const RAIL_OUT = 0.03;
const SILL = { out: 0.06, high: 0.09, past: 0.06 } as const;
const LINTEL = { out: 0.015, high: 0.2, past: 0.12 } as const;
const WIDE_WINDOW = 1.35;
const FRONT_DOOR = { out: 0.07, casing: 0.11, landing: 1, tread: 0.3, riser: 0.18, past: 0.25 } as const;
const STEP_TINT = tintOf("#a7a297");
const PANEL_LINES = 4;
const GROOVE_OUT = 0.008;
const SPANDREL_SHARE = 0.26;

export function writeWall(writers: Writers, recipe: Recipe, shape: WallShape, isNear: boolean): void {
  const { frame, bottom, top, rows, holes = [] } = shape;
  const tint = tintOf(recipe.tint);
  const { lowerWall } = recipe;
  const line = bottom + (lowerWall?.meters ?? 0);
  const face = (rect: Rect): void => outsideHoles(rect, holes).forEach(solid);
  const solid = (rect: Rect): void => {
    if (lowerWall === undefined) return writeRect(writers, recipe.wall, frame, rect, 0, tint);
    const lowerTint = tintOf(lowerWall.tint);
    for (const { isLower, ...part } of splitAtLine(rect, line)) {
      writeRect(writers, recipe.wall, frame, part, 0, isLower ? lowerTint : tint);
      if (isLower && isNear && lowerWall.isGrooved === true) for (const groove of groovesOf(part, line)) writeRect(writers, recipe.wall, frame, groove, GROOVE_OUT, shaded(lowerTint, 0.42));
    }
  };
  let level = bottom;
  for (const row of rows) {
    if (row.bottom > level) face({ left: 0, right: frame.length, bottom: level, top: row.bottom });
    let along = 0;
    for (const opening of row.openings) {
      if (opening.foot !== undefined) {
        const write = footWriterOf(opening.kind);
        write(writers, recipe, frame, { ...opening, foot: opening.foot });
        continue;
      }
      if (opening.left > along) face({ left: along, right: opening.left, bottom: row.bottom, top: row.top });
      const rect = { left: opening.left, right: opening.right, bottom: opening.raised?.base ?? row.bottom, top: opening.raised?.ceiling ?? row.top };
      if (rect.bottom > row.bottom) face({ ...rect, bottom: row.bottom, top: rect.bottom });
      if (rect.top < row.top) face({ ...rect, bottom: rect.top, top: row.top });
      if (isNear) writeOpening(writers, lowerWall !== undefined && rect.top <= line ? { ...recipe, tint: lowerWall.tint } : recipe, frame, rect, opening);
      else writeFarOpening(writers, recipe, frame, rect, opening);
      along = opening.right;
    }
    if (along < frame.length) face({ left: along, right: frame.length, bottom: row.bottom, top: row.top });
    level = row.top;
  }
  if (top > level) face({ left: 0, right: frame.length, bottom: level, top });
}

type FootWriter = (writers: Writers, recipe: Recipe, frame: Frame, opening: WallOpening & Readonly<{ foot: DoorFoot }>) => void;
const footWriterOf = (kind: WallOpening["kind"]): FootWriter => (kind === "shopDoor" ? writeShopDoor : kind === "vehicleGate" || kind === "garageDoor" ? writeGate : writeFrontDoor);

type Surface = keyof Writers;

function writeRect(writers: Writers, surface: Surface, { at }: Frame, { left, right, bottom, top }: Rect, out: number, tint: Tint): void {
  writers[surface].quad([at(left, bottom, out), at(right, bottom, out), at(right, top, out), at(left, top, out)], tint, [left, bottom, right, top]);
}

const flat = ({ at }: Frame, { left, right, bottom, top }: Rect, out: number): Corners => [at(left, bottom, out), at(right, bottom, out), at(right, top, out), at(left, top, out)];

function writeFarOpening(writers: Writers, recipe: Recipe, frame: Frame, rect: Rect, { kind, blind }: WallOpening): void {
  if (kind === "deck") return writeRect(writers, "void", frame, rect, 0, VOID);
  if (kind === "garageDoor") return writeRect(writers, "paint", frame, rect, 0, tintOf(recipe.accent));
  writeGlass(writers, frame, { rect, out: 0, blind, glass: glassOf(recipe) });
}

const glassOf = ({ window }: Recipe): Tint => (window.glass === undefined ? GLASS : tintOf(window.glass));

function writeGlass(writers: Writers, frame: Frame, { rect, out, blind, glass }: Readonly<{ rect: Rect; out: number; blind: number; glass: Tint }>): void {
  const split = rect.top - (rect.top - rect.bottom) * blind;
  const spot = frame.at((rect.left + rect.right) / 2, rect.top, 0);
  writers.glass.quad(flat(frame, { ...rect, top: split }, out), glass, windowUv(spot, [0, 1 - blind]));
  if (blind > 0) writers.glass.quad(flat(frame, { ...rect, bottom: split }, out), BLIND, windowUv(spot, [1 - blind, 1]));
}

function writeOpening(writers: Writers, recipe: Recipe, frame: Frame, rect: Rect, opening: WallOpening): void {
  switch (opening.kind) {
    case "deck": return writeDeck(writers, recipe, frame, rect);
    case "door":
    case "vehicleGate":
    case "shopDoor": return;
    case "garageDoor": return writeGarageDoor(writers, recipe, frame, rect);
    case "shopWindow": return writeShopWindow(writers, recipe, frame, rect);
    case "window": return writeWindow(writers, recipe, frame, rect, opening.blind);
  }
}

function writeReveal(writers: Writers, surface: Surface, { at }: Frame, { left, right, bottom, top }: Rect, depth: number, tint: Tint): void {
  const writer = writers[surface];
  const side = [0, bottom, depth, top] as const;
  const flat = [left, 0, right, depth] as const;
  writer.quad([at(left, bottom, 0), at(left, bottom, -depth), at(left, top, -depth), at(left, top, 0)], tint, side);
  writer.quad([at(right, bottom, -depth), at(right, bottom, 0), at(right, top, 0), at(right, top, -depth)], tint, side);
  writer.quad([at(left, bottom, 0), at(right, bottom, 0), at(right, bottom, -depth), at(left, bottom, -depth)], tint, flat);
  writer.quad([at(left, top, -depth), at(right, top, -depth), at(right, top, 0), at(left, top, 0)], tint, flat);
}

function writeBars(writers: Writers, frame: Frame, { left, right, bottom, top }: Rect, out: number, tint: Tint): void {
  const bars: readonly Rect[] = [
    { left, right: left + BAR, bottom, top },
    { left: right - BAR, right, bottom, top },
    { left: left + BAR, right: right - BAR, bottom, top: bottom + BAR },
    { left: left + BAR, right: right - BAR, bottom: top - BAR, top },
  ];
  for (const bar of bars) writeRect(writers, "paint", frame, bar, out, tint);
}

export function mullionsOf({ left, right }: Pick<Rect, "left" | "right">, paneMeters: number | undefined): number[] {
  const width = right - left;
  if (paneMeters === undefined) return width > WIDE_WINDOW ? [(left + right) / 2] : [];
  const panes = Math.max(1, Math.round(width / paneMeters));
  return Array.from({ length: panes - 1 }, (_, index) => left + ((index + 1) * width) / panes);
}

function writeWindow(writers: Writers, recipe: Recipe, frame: Frame, rect: Rect, blind: number): void {
  const { window: look, wall, trim } = recipe;
  const [paint, edge] = [tintOf(recipe.frame), tintOf(trim)];
  const { left, right, bottom, top } = rect;
  writeReveal(writers, wall === "siding" ? "paint" : wall, frame, rect, look.depth, wall === "siding" ? edge : tintOf(recipe.tint));
  writeGlass(writers, frame, { rect, out: -look.depth, blind, glass: glassOf(recipe) });
  const front = RAIL_OUT - look.depth;
  writeBars(writers, frame, rect, front, paint);
  if (look.kind === "sash" || look.kind === "lancet") {
    const rail = (bottom + top) / 2;
    writeRect(writers, "paint", frame, { left: left + BAR, right: right - BAR, bottom: rail - BAR / 2, top: rail + BAR / 2 }, front, paint);
  }
  for (const at of mullionsOf(rect, look.paneMeters)) writeRect(writers, "paint", frame, { left: at - BAR / 2, right: at + BAR / 2, bottom: bottom + BAR, top: top - BAR }, front, paint);
  if (fillsStorey(look)) return writeRect(writers, "paint", frame, { left: left + BAR, right: right - BAR, bottom, top: bottom + (top - bottom) * SPANDREL_SHARE }, front, shaded(paint, 0.7));
  writeBox(writers.paint, frame, { left: left - SILL.past, right: right + SILL.past, bottom: bottom - SILL.high, top: bottom, back: 0, front: SILL.out }, edge);
  if (wall === "siding") writeCasing(writers, frame, rect, edge);
  else if (wall === "brick") writeBox(writers.paint, frame, { left: left - LINTEL.past, right: right + LINTEL.past, bottom: top, top: top + LINTEL.high, back: 0, front: LINTEL.out }, shaded(edge, 0.92));
}

function writeCasing(writers: Writers, frame: Frame, { left, right, bottom, top }: Rect, tint: Tint): void {
  const wide = 0.1;
  const box = (span: Rect): void => writeBox(writers.paint, frame, { ...span, back: 0, front: 0.025 }, tint);
  box({ left: left - wide, right: left, bottom, top: top + wide });
  box({ left: right, right: right + wide, bottom, top: top + wide });
  box({ left, right, bottom: top, top: top + wide });
}

function writeFrontDoor(writers: Writers, recipe: Recipe, frame: Frame, { left, right, foot: { bottom, top, drop } }: Pick<WallOpening, "left" | "right"> & Readonly<{ foot: DoorFoot }>): void {
  const trim = tintOf(recipe.trim);
  const { out, casing, landing, tread, riser, past } = FRONT_DOOR;
  const rect = { left, right, bottom, top };
  writeBox(writers.paint, frame, { left: left - casing, right: right + casing, bottom, top: top + casing, back: 0, front: out }, trim);
  writeRect(writers, "paint", frame, rect, out + 0.005, tintOf(recipe.accent));
  writers.glass.quad(flat(frame, { left: left + 0.22, right: right - 0.22, bottom: bottom + (top - bottom) * 0.52, top: top - 0.2 }, out + 0.01), GLASS, windowUv(frame.at(left, top, 0)));
  const steps = Math.max(0, Math.ceil(drop / riser) - 1);
  for (let step = 0; step <= steps; step++) {
    const level = bottom - (step * drop) / (steps + 1);
    writeBox(writers.concrete, frame, { left: left - past, right: right + past, bottom: bottom - drop - 1, top: level, back: 0, front: landing + step * tread }, STEP_TINT);
  }
}

function writeGarageDoor(writers: Writers, recipe: Recipe, frame: Frame, rect: Rect): void {
  const depth = 0.12;
  const tint = tintOf(recipe.accent);
  const high = (rect.top - rect.bottom) / PANEL_LINES;
  writeReveal(writers, "paint", frame, rect, depth, tintOf(recipe.trim));
  writeRect(writers, "paint", frame, rect, -depth, shaded(tint, 0.55));
  for (let panel = 0; panel < PANEL_LINES; panel++) {
    writeRect(writers, "paint", frame, { left: rect.left, right: rect.right, bottom: rect.bottom + panel * high + 0.02, top: rect.bottom + (panel + 1) * high - 0.01 }, 0.015 - depth, tint);
  }
}

function writeShopWindow(writers: Writers, recipe: Recipe, frame: Frame, rect: Rect): void {
  const depth = 0.22;
  const paint = tintOf(recipe.frame);
  const transom = rect.top - 0.55;
  writeReveal(writers, "paint", frame, rect, depth, paint);
  writers.glass.quad(flat(frame, rect, -depth), SHOP_GLASS, ALWAYS_LIT);
  writeBars(writers, frame, rect, 0.04 - depth, paint);
  writeRect(writers, "paint", frame, { left: rect.left + BAR, right: rect.right - BAR, bottom: transom - BAR / 2, top: transom + BAR / 2 }, 0.04 - depth, paint);
}

function writeDeck(writers: Writers, recipe: Recipe, frame: Frame, rect: Rect): void {
  writeReveal(writers, "concrete", frame, rect, recipe.window.depth, shaded(tintOf(recipe.tint), 0.8));
  writeRect(writers, "void", frame, rect, -recipe.window.depth, VOID);
}
