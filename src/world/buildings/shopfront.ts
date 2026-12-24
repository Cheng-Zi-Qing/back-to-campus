import { ALWAYS_LIT } from "../../architecture/windowRooms";
import type { Stretch } from "./massing";
import { shaded, tintOf, writeBox } from "./meshWriter";
import type { Frame, Writers } from "./meshWriter";
import type { Recipe } from "./recipe";
import type { DoorFoot, WallOpening, WallRow, WallSpan } from "./wallPlan";

export type Fascia = Readonly<{ bottom: number; top: number }>;

const PANES_PER_DOOR = 5;
const DOOR = { width: 1.1, height: 2.3, lowest: 1.95, step: 0.05, inset: 0.12 } as const;
const BESIDE_DOOR = 0.2;
const NARROWEST_GLASS = 0.5;
const SAME_PANE = 0.3;
const CASING = { out: 0.07, wide: 0.1 } as const;
const STILE = { side: 0.09, low: 0.28, high: 0.12 } as const;
const HANDLE = { from: 0.95, to: 1.35, wide: 0.04, inset: 0.16, out: 0.13 } as const;
const HANDLE_TINT = tintOf("#b9b6ae");
const SILL_TINT = tintOf("#a7a297");
const DOOR_GLASS = tintOf("#2b363b");
const FASCIA = { gap: 0.08, high: 0.6 } as const;

const isShopGlass = ({ kind }: WallOpening): boolean => kind === "shopWindow";

export function withShopDoors(rows: readonly WallRow[], { groundAt }: WallSpan): WallRow[] {
  return rows.map((row) => {
    const panes = row.openings.filter(isShopGlass);
    const doors = Math.ceil(panes.length / PANES_PER_DOOR);
    const chosen = new Set(Array.from({ length: doors }, (_, index) => panes[Math.floor(((index + 0.5) * panes.length) / doors)]));
    return { ...row, openings: row.openings.flatMap((opening) => (chosen.has(opening) ? doorInPane(opening, row, groundAt) : [opening])) };
  });
}

function doorInPane(pane: WallOpening, row: WallRow, groundAt: WallSpan["groundAt"]): WallOpening[] {
  const left = pane.left + DOOR.inset;
  const right = left + DOOR.width;
  const [low, high] = [groundAt(left), groundAt(right)].sort((a, b) => a - b) as [number, number];
  const bottom = high + DOOR.step;
  const top = Math.min(bottom + DOOR.height, row.top);
  if (top - bottom < DOOR.lowest || right + DOOR.inset > pane.right) return [pane];
  const door: WallOpening = { kind: "shopDoor", left, right, blind: 0, foot: { bottom, top, drop: bottom - low } };
  const glass = { ...pane, left: right + BESIDE_DOOR };
  return glass.right - glass.left < NARROWEST_GLASS ? [door] : [door, glass];
}

export function planFascia(rows: readonly WallRow[]): Fascia | null {
  const glass = rows.find(({ openings }) => openings.some(isShopGlass));
  if (glass === undefined) return null;
  const bottom = glass.top + FASCIA.gap;
  const next = rows.find((row) => row.bottom > glass.top)?.bottom ?? Number.POSITIVE_INFINITY;
  const top = Math.min(bottom + FASCIA.high, next - FASCIA.gap);
  return top > bottom ? { bottom, top } : null;
}

export const awningSpans = (openings: readonly WallOpening[]): Stretch[] =>
  openings.reduce<Stretch[]>((spans, { left, right }) => {
    const last = spans.at(-1);
    return last !== undefined && left - last.right < SAME_PANE ? [...spans.slice(0, -1), { left: last.left, right }] : [...spans, { left, right }];
  }, []);

type ShopDoor = Readonly<{ left: number; right: number; foot: DoorFoot }>;

export function writeShopDoor(writers: Writers, recipe: Recipe, frame: Frame, { left, right, foot: { bottom, top, drop } }: ShopDoor): void {
  const paint = tintOf(recipe.frame);
  const { out, wide } = CASING;
  const glass = { left: left + STILE.side, right: right - STILE.side, bottom: bottom + STILE.low, top: top - STILE.high };
  const face = out + 0.01;
  writeBox(writers.paint, frame, { left: left - wide, right: right + wide, bottom, top, back: 0, front: out }, shaded(paint, 0.8));
  writers.glass.quad([frame.at(glass.left, glass.bottom, face), frame.at(glass.right, glass.bottom, face), frame.at(glass.right, glass.top, face), frame.at(glass.left, glass.top, face)], DOOR_GLASS, ALWAYS_LIT);
  writeBox(writers.metal, frame, { left: right - HANDLE.inset - HANDLE.wide, right: right - HANDLE.inset, bottom: bottom + HANDLE.from, top: bottom + HANDLE.to, back: out, front: HANDLE.out }, HANDLE_TINT);
  writeBox(writers.concrete, frame, { left: left - wide, right: right + wide, bottom: bottom - drop - 0.5, top: bottom, back: 0, front: out + 0.12 }, SILL_TINT);
}
