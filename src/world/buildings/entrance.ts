import { ALWAYS_LIT } from "../../architecture/windowRooms";
import type { Building } from "../mapPackage";
import { shaded, tintOf, writeBox } from "./meshWriter";
import type { Frame, Tint, Writer, Writers } from "./meshWriter";
import type { Recipe } from "./recipe";
import type { WallRow } from "./wallPlan";

export type EntranceStyle = "surround" | "canopy" | "glazed";
export type Entrance = Readonly<{ along: number; bottom: number; top: number; width: number }>;

const lobbyGlass = ({ glass }: Writers): Writer => ({ ...glass, quad: (corners, tint) => glass.quad(corners, tint, ALWAYS_LIT) });

const THRESHOLD = 0.12;
const DOORWAY = { height: 2.35, wide: 2.9, narrow: 1.9 } as const;
const PIER = 0.34;
const HEAD = 0.42;
const LEAST_ROOM = 2.2;
const OUT = 1.15;
const DOOR_OUT = 0.35;
const CANOPY = { past: 0.3, out: 1.55, thick: 0.16 } as const;
const LEAF_FRAME = 0.09;
const APRON = { past: 0.5, deep: 2 } as const;
const APRON_OUT: Readonly<Record<EntranceStyle, number>> = { surround: 2.1, canopy: 2.9, glazed: 2.7 };
const WIDE_WALL = 7;
const CLEAR = 0.15;
const GLASS = tintOf("#202a30");
const STEEL = tintOf("#b9b7ae");
const APRON_TINT = tintOf("#a7a297");
const LAST_STONE_YEAR = 1945;
const FIRST_GLASS_YEAR = 1990;
const SLAB = { past: 0.9, out: 2.6, thick: 0.32, post: 0.16, inset: 0.25 } as const;
const SCREEN = { out: 0.14, frame: 0.08, sidelight: 0.55 } as const;
const VESTIBULE = { out: 1.7, bar: 0.08, past: 0.3, thick: 0.14 } as const;
const SLAB_TINT = tintOf("#b4aea2");
const POST_TINT = tintOf("#4b4e50");
const DARK_METAL = tintOf("#33383b");
const VESTIBULE_GLASS = tintOf("#2f434a");

export function entranceStyleOf({ year, look }: Pick<Building, "year" | "look">): EntranceStyle {
  if (year !== null) return year <= LAST_STONE_YEAR ? "surround" : year < FIRST_GLASS_YEAR ? "canopy" : "glazed";
  if (!look || look.windows === "sash") return "surround";
  return look.windows === "glazed" || look.windows === "strip" || look.wall === "metal" ? "glazed" : "canopy";
}

export function planEntrance({ length, top, along: wanted = length / 2 }: Readonly<{ length: number; top: number; along?: number }>, outsideAt: (along: number) => number): Entrance | null {
  const width = (length >= WIDE_WALL ? DOORWAY.wide : DOORWAY.narrow) + 2 * PIER;
  if (length < width) return null;
  const along = Math.min(length - width / 2, Math.max(width / 2, wanted));
  const bottom = outsideAt(along) + THRESHOLD;
  const room = Math.min(DOORWAY.height + HEAD, top - bottom);
  return room < LEAST_ROOM ? null : { along, bottom, top: bottom + room, width };
}

export function clearBehind(rows: readonly WallRow[], { along, bottom, top, width }: Entrance): WallRow[] {
  const [left, right] = [along - width / 2 - CLEAR, along + width / 2 + CLEAR];
  return rows.map((row) => (row.bottom > top + CLEAR || row.top < bottom ? row : { ...row, openings: row.openings.filter((opening) => opening.right < left || opening.left > right) }));
}

type EntranceInput = Readonly<{ frame: Frame; entrance: Entrance; isNear: boolean }>;

type Doorway = Readonly<{ left: number; right: number; bottom: number; head: number; top: number }>;
type StyleWriter = (writers: Writers, recipe: Recipe, scene: Readonly<{ frame: Frame; doorway: Doorway; isNear: boolean }>) => void;

const STYLE_WRITERS: Readonly<Record<EntranceStyle, StyleWriter>> = { surround: writeSurround, canopy: writeSlabCanopy, glazed: writeVestibule };

export function writeEntrance(writers: Writers, recipe: Recipe, { frame, entrance, isNear }: EntranceInput): void {
  const { along, bottom, top, width } = entrance;
  const [left, right] = [along - width / 2, along + width / 2];
  const head = Math.max(top - HEAD, Math.min(top - 0.1, bottom + DOORWAY.height));
  const style = recipe.entranceStyle ?? "surround";
  const apron = APRON_OUT[style];
  writeBox(writers.concrete, frame, { left: left - APRON.past, right: right + APRON.past, bottom: bottom - APRON.deep, top: bottom, back: 0, front: apron }, APRON_TINT);
  STYLE_WRITERS[style](writers, recipe, { frame, doorway: { left, right, bottom, head, top }, isNear });
}

function writeSurround(writers: Writers, recipe: Recipe, { frame, doorway: { left, right, bottom, head, top }, isNear }: Parameters<StyleWriter>[2]): void {
  const trim = tintOf(recipe.trim);
  writeBox(writers.paint, frame, { left, right: left + PIER, bottom, top: head, back: 0, front: OUT }, trim);
  writeBox(writers.paint, frame, { left: right - PIER, right, bottom, top: head, back: 0, front: OUT }, trim);
  writeBox(writers.paint, frame, { left, right, bottom: head, top, back: 0, front: OUT }, trim);
  writeBox(writers.paint, frame, { left: left - CANOPY.past, right: right + CANOPY.past, bottom: top, top: top + CANOPY.thick, back: 0, front: CANOPY.out }, shaded(trim, 0.8));
  const opening = { left: left + PIER, right: right - PIER, bottom, top: head };
  writeBox(writers.paint, frame, { ...opening, back: 0, front: DOOR_OUT }, tintOf(recipe.accent));
  if (isNear) writeLeaves(writers, frame, { ...opening, out: DOOR_OUT, glass: GLASS });
}

function writeSlabCanopy(writers: Writers, _: Recipe, { frame, doorway: { left, right, bottom, head, top }, isNear }: Parameters<StyleWriter>[2]): void {
  const slab = { left: left - SLAB.past, right: right + SLAB.past };
  writeBox(writers.concrete, frame, { ...slab, bottom: top - SLAB.thick, top, back: 0, front: SLAB.out }, SLAB_TINT);
  for (const post of [slab.left + SLAB.inset, slab.right - SLAB.inset - SLAB.post]) {
    writeBox(writers.paint, frame, { left: post, right: post + SLAB.post, bottom, top: top - SLAB.thick, back: SLAB.out - SLAB.inset - SLAB.post, front: SLAB.out - SLAB.inset }, POST_TINT);
  }
  writeScreen(writers, frame, { left, right, bottom, top: Math.min(head, top - SLAB.thick), out: SCREEN.out, glass: GLASS }, isNear);
}

function writeVestibule(writers: Writers, _: Recipe, { frame, doorway: { left, right, bottom, top }, isNear }: Parameters<StyleWriter>[2]): void {
  const { out, bar, past, thick } = VESTIBULE;
  const eave = top - thick;
  writeBox(writers.paint, frame, { left: left - past, right: right + past, bottom: eave, top, back: 0, front: out + past }, DARK_METAL);
  for (const side of [left, right - bar]) {
    for (const front of [bar, out]) writeBox(writers.paint, frame, { left: side, right: side + bar, bottom, top: eave, back: front - bar, front }, DARK_METAL);
    writeBox(lobbyGlass(writers), frame, { left: side + bar / 4, right: side + (bar * 3) / 4, bottom, top: eave, back: bar, front: out - bar }, VESTIBULE_GLASS);
  }
  writeScreen(writers, frame, { left: left + bar, right: right - bar, bottom, top: eave, out, glass: VESTIBULE_GLASS }, isNear);
}

type Leaves = Readonly<{ left: number; right: number; bottom: number; top: number; out: number; glass: Tint }>;

function writeScreen(writers: Writers, frame: Frame, screen: Leaves, isNear: boolean): void {
  const { left, right, bottom, top, out, glass } = screen;
  writeBox(writers.paint, frame, { left, right, bottom, top, back: Math.max(0, out - SCREEN.out), front: out }, DARK_METAL);
  const room = (right - left - DOORWAY.narrow) / 2;
  const side = room > SCREEN.sidelight ? room : 0;
  for (const start of side === 0 ? [] : [left, right - side]) {
    writeBox(lobbyGlass(writers), frame, { left: start + SCREEN.frame, right: start + side - SCREEN.frame / 2, bottom: bottom + SCREEN.frame, top: top - SCREEN.frame, back: out, front: out + 0.01 }, glass);
  }
  if (isNear) writeLeaves(writers, frame, { ...screen, left: left + side, right: right - side });
  else writeBox(lobbyGlass(writers), frame, { left: left + side, right: right - side, bottom: bottom + SCREEN.frame, top: top - SCREEN.frame, back: out, front: out + 0.01 }, glass);
}

function writeLeaves(writers: Writers, frame: Frame, { left, right, bottom, top, out, glass }: Leaves): void {
  const leaves = right - left > DOORWAY.narrow + 0.1 ? 3 : 2;
  const wide = (right - left) / leaves;
  for (let leaf = 0; leaf < leaves; leaf++) {
    const start = left + leaf * wide;
    writeBox(lobbyGlass(writers), frame, { left: start + LEAF_FRAME, right: start + wide - LEAF_FRAME, bottom: bottom + 0.28, top: top - LEAF_FRAME, back: out, front: out + 0.01 }, glass);
    writeBox(writers.paint, frame, { left: start + LEAF_FRAME, right: start + wide - LEAF_FRAME, bottom: bottom + 1, top: bottom + 1.06, back: out, front: out + 0.07 }, STEEL);
  }
}
