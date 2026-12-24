import { randomBetween } from "../../random";
import type { Random } from "../../random";
import type { Recipe } from "./recipe";

export type OpeningKind = "window" | "door" | "shopDoor" | "shopWindow" | "garageDoor" | "vehicleGate" | "deck";
export type Storey = Readonly<{ base: number; ceiling: number }>;
export type DoorFoot = Readonly<{ bottom: number; top: number; drop: number }>;
export type WallOpening = Readonly<{ kind: OpeningKind; left: number; right: number; blind: number; foot?: DoorFoot; raised?: Storey }>;
export type WallRow = Readonly<{ bottom: number; top: number; openings: readonly WallOpening[] }>;
export type WallSpan = Readonly<{ length: number; bottom: number; top: number; isStreet: boolean; groundAt: (along: number) => number; doorAt?: number }>;

const EDGE = 0.35;
const GAP = 0.2;
const HEAD_ROOM = 0.25;
const ABOVE_GROUND = 0.15;
const DOOR = { width: 1.1, height: 2.15, lowest: 1.95 } as const;
const LOW_EAVE_ROOM = 0.12;
const STEEP_PAVEMENT = 1.2;
const LEAST_STREET_WALL = 1.9;
const NARROWEST_GARAGE_DOOR = 2;
const GARAGE_DOOR = { width: 2.6, height: 2.2, gap: 0.5 } as const;
const SHOP = { sill: 0.45, height: 2.55, pane: 2.4, pier: 0.35, doorway: 1.2 } as const;
const BLIND_SHARE = 0.45;
const TOLERANCE = 1e-6;
const AREAWAY = { aboveGround: 0.3, least: 0.8 } as const;
const LEAST_SHOWN = 0.7;
const MULLION = { bay: 0.24, wall: 0.08 } as const;

function pavementLevel({ groundFloor }: Recipe, { length, bottom, top, isStreet, groundAt }: WallSpan): number {
  if (!isStreet || groundFloor === "same") return bottom;
  const [left, middle, right] = [groundAt(0), groundAt(length / 2), groundAt(length)];
  const highest = Math.max(left, middle, right);
  const level = highest - Math.min(left, middle, right) > STEEP_PAVEMENT ? middle : highest;
  return top - level < LEAST_STREET_WALL ? bottom : Math.max(bottom, level);
}

type FitRow = (row: WallRow, span: WallSpan, ceiling: number) => WallRow[];

export const planWall = (recipe: Recipe, wall: WallSpan, random: Random): WallRow[] => planRows(recipe, wall, { random, fitWindows: (row, span, ceiling) => fitted(row, span, fillsStorey(recipe.window) ? null : ceiling) });

export function planHillsideWall(recipe: Recipe, wall: WallSpan, random: Random): WallRow[] {
  const limitOf = (ceiling: number): number | null => (fillsStorey(recipe.window) ? null : ceiling);
  return planRows(recipe, wall, { random, fitWindows: (row, span, ceiling) => withRaisedWindows(fitted(row, span, limitOf(ceiling)), row, { span, ceiling }) });
}

function planRows(recipe: Recipe, wall: WallSpan, { random, fitWindows }: Readonly<{ random: Random; fitWindows: FitRow }>): WallRow[] {
  const { window: look, groundFloor } = recipe;
  const span = { ...wall, bottom: pavementLevel(recipe, wall) };
  const height = span.top - span.bottom;
  const floors = Math.max(1, Math.round(height / recipe.floorMeters));
  const floorHeight = height / floors;
  const rows: WallRow[] = [];
  for (let floor = 0; floor < floors; floor++) {
    const base = span.bottom + floor * floorHeight;
    const ceiling = span.bottom + (floor + 1) * floorHeight;
    const special = floor === 0 && span.isStreet ? streetRow(recipe, span, base) : null;
    if (special !== null) rows.push(...fitted(special, span, ceiling));
    else if (floor === 0 && groundFloor === "garageDoor" && look.kind === "none") continue;
    else if (!hasWindowsOn(look, floor, floors)) continue;
    else rows.push(...fitWindows(windowRow(recipe, span, { base, ceiling }, random), span, ceiling));
  }
  return rows;
}

function hasWindowsOn({ storeys }: Recipe["window"], floor: number, floors: number): boolean {
  if (storeys === "top") return floor === floors - 1;
  return storeys !== "aboveGround" || floor > 0 || floors === 1;
}

export const fillsStorey = ({ fills }: Recipe["window"]): boolean => fills === "floor" || fills === "wall";

function windowRow({ window: look, bayMeters }: Recipe, { length }: WallSpan, { base, ceiling }: Storey, random: Random): WallRow {
  const fillsFloor = fillsStorey(look);
  const bottom = fillsFloor ? base : base + look.sill;
  const usable = length - 2 * EDGE;
  const count = look.kind === "none" || usable < look.width ? 0 : Math.max(1, Math.floor((usable + GAP) / Math.max(bayMeters, look.width + GAP)));
  const bay = length / Math.max(1, count);
  const width = look.fills === "bay" || look.fills === "wall" ? bay - (look.pierMeters ?? MULLION[look.fills]) : look.width;
  const openings = Array.from({ length: count }, (_, index): WallOpening => {
    const middle = (index + 0.5) * bay;
    const blind = random() < BLIND_SHARE && look.fills !== "wall" ? randomBetween(random, 0.2, 0.7) : 0;
    return { kind: look.kind === "deck" ? "deck" : "window", left: middle - width / 2, right: middle + width / 2, blind };
  });
  return { bottom, top: fillsFloor ? ceiling : bottom + look.height, openings };
}

export function floorLevels({ floorMeters }: Recipe, bottom: number, top: number): number[] {
  const floors = Math.max(1, Math.round((top - bottom) / floorMeters));
  return Array.from({ length: floors }, (_, index) => bottom + ((index + 1) * (top - bottom)) / floors);
}

function streetRow({ groundFloor }: Recipe, { length }: WallSpan, base: number): WallRow | null {
  if (groundFloor === "garageDoor") return garageRow(length, base);
  return groundFloor === "storefront" ? shopRow(length, base) : null;
}

function garageRow(length: number, base: number): WallRow | null {
  const { height, gap } = GARAGE_DOOR;
  const width = Math.min(GARAGE_DOOR.width, length - 2 * EDGE);
  if (width < NARROWEST_GARAGE_DOOR) return null;
  const count = Math.min(4, Math.floor((length - 2 * EDGE + gap + TOLERANCE) / (width + gap)));
  const start = (length - count * width - (count - 1) * gap) / 2;
  const openings = Array.from({ length: count }, (_, index): WallOpening => ({ kind: "garageDoor", left: start + index * (width + gap), right: start + index * (width + gap) + width, blind: 0 }));
  return { bottom: base + ABOVE_GROUND, top: base + height, openings };
}

function shopRow(length: number, base: number): WallRow | null {
  const usable = length - 2 * EDGE;
  if (usable < SHOP.pane) return null;
  const count = Math.max(1, Math.round((usable + SHOP.pier) / (SHOP.pane + SHOP.pier)));
  const pane = (usable - (count - 1) * SHOP.pier) / count;
  const openings = Array.from({ length: count }, (_, index): WallOpening => {
    const left = EDGE + index * (pane + SHOP.pier);
    return { kind: "shopWindow", left, right: left + pane, blind: 0 };
  });
  return { bottom: base + SHOP.sill, top: base + SHOP.sill + SHOP.height, openings };
}

export function withDoor(rows: readonly WallRow[], span: WallSpan): WallRow[] {
  const middle = Math.min(span.length - DOOR.width / 2 - EDGE, Math.max(DOOR.width / 2 + EDGE, span.length * (span.doorAt ?? 0.5)));
  const ground = span.groundAt(middle);
  const bottom = Math.max(span.bottom, ground) + ABOVE_GROUND;
  const top = Math.min(bottom + DOOR.height, Math.max(bottom + DOOR.lowest, span.top - LOW_EAVE_ROOM));
  if (span.length < DOOR.width + 2 * EDGE || top + LOW_EAVE_ROOM > span.top + TOLERANCE) return [...rows];
  const [left, right] = [middle - DOOR.width / 2, middle + DOOR.width / 2];
  return withOverlay(rows, { kind: "door", left, right, blind: 0, foot: { bottom, top, drop: bottom - ground } });
}

export function withOverlay(rows: readonly WallRow[], door: WallOpening & Readonly<{ foot: DoorFoot }>, floor = Number.NEGATIVE_INFINITY): WallRow[] {
  const { left, right, foot: { bottom, top } } = door;
  const isBeside = (row: WallRow): boolean => row.bottom < top + HEAD_ROOM && row.top > bottom - HEAD_ROOM;
  const cleared = rows.map((row) => (isBeside(row) ? { ...row, openings: row.openings.filter((opening) => opening.right < left - GAP || opening.left > right + GAP) } : row));
  const host = cleared.findIndex(isBeside);
  if (host === -1) return [...cleared, { bottom: Math.max(floor, bottom), top: Math.max(floor, top), openings: [door] }].sort((a, b) => a.bottom - b.bottom);
  return cleared.map((row, index) => (index === host ? { ...row, openings: [...row.openings, door].sort((a, b) => a.left - b.left) } : row));
}

function fitted(row: WallRow, { length, top: wallTop, groundAt }: WallSpan, ceiling: number | null): WallRow[] {
  const top = Math.min(row.top, ceiling === null ? row.top : ceiling - HEAD_ROOM, wallTop - HEAD_ROOM);
  if (top - row.bottom < Math.max(0.5, LEAST_SHOWN * (row.top - row.bottom))) return [];
  const openings = row.openings.filter(({ left, right }) => left >= -TOLERANCE && right <= length + TOLERANCE && Math.max(groundAt(left), groundAt(right)) + ABOVE_GROUND <= row.bottom + TOLERANCE);
  return openings.length === 0 ? [] : [{ ...row, top, openings }];
}

const isBuried = (row: WallRow, { groundAt }: WallSpan, { left, right }: WallOpening): boolean => Math.max(groundAt(left), groundAt(right)) + ABOVE_GROUND > row.bottom + TOLERANCE;

function withRaisedWindows(kept: readonly WallRow[], row: WallRow, { span, ceiling }: Readonly<{ span: WallSpan; ceiling: number }>): WallRow[] {
  const highest = Math.min(ceiling, span.top) - HEAD_ROOM;
  const lifted = row.openings.filter((opening) => opening.kind === "window" && isBuried(row, span, opening)).flatMap((opening) => raisedWindow(row, opening, { span, highest }));
  if (lifted.length === 0) return [...kept];
  const [whole] = kept;
  const openings = [...(whole?.openings ?? []), ...lifted].sort((a, b) => a.left - b.left);
  const shown = [...(whole === undefined ? [] : [{ base: whole.bottom, ceiling: whole.top }]), ...lifted.map(({ raised }) => raised)];
  return [{ bottom: Math.min(...shown.map(({ base }) => base)), top: Math.max(...shown.map((storey) => storey.ceiling)), openings: openings.map((opening) => (opening.raised === undefined && whole !== undefined ? { ...opening, raised: { base: whole.bottom, ceiling: whole.top } } : opening)) }];
}

function raisedWindow(row: WallRow, opening: WallOpening, { span, highest }: Readonly<{ span: WallSpan; highest: number }>): (WallOpening & Readonly<{ raised: Storey }>)[] {
  const lowest = Math.max(span.groundAt(opening.left), span.groundAt(opening.right)) + AREAWAY.aboveGround;
  const usual = Math.min(row.top, highest);
  const top = usual - lowest >= AREAWAY.least ? usual : highest;
  const base = Math.max(lowest, top - (row.top - row.bottom));
  return top - base < AREAWAY.least ? [] : [{ ...opening, raised: { base, ceiling: top } }];
}
