import type { Building } from "../mapPackage";
import type { Stretch, WallSide } from "./massing";
import { shaded, tintOf, wallFrame, writeBox } from "./meshWriter";
import type { BoxSpan, Frame, Tint, Writers } from "./meshWriter";
import { writeEnclosedPorch, writeTaperedPorch } from "./flatPorch";
import { writePiers } from "./pieredPorch";
import type { Recipe } from "./recipe";

export type PorchLook = "none" | "full" | "portico" | "balcony" | "piers" | "tapered" | "enclosed";
const FULL_WIDTH: readonly PorchLook[] = ["full", "balcony", "piers", "tapered", "enclosed"];
type SidedFrame = Frame & Readonly<{ length: number }>;

const DECK_TINT = tintOf("#8f8b82");
const SHINGLES = "#6a6560";
const PORCH = { depth: 2, widest: 7, narrowest: 3, high: 2.55, rise: 0.55, over: 0.25, thick: 0.12, post: 0.14, spacing: 2.4 } as const;
const DEEP_PORCH = 2.5;
const PORTICO = { wide: 3.7, depth: 1.7, column: 0.24 } as const;
const FRONT_PLANE = 2.2;
const RAILING = { high: 0.95, bar: 0.07, post: 0.16, spacing: 0.24, baluster: 0.045 } as const;
const STEPS = { wide: 2, deep: 0.32, high: 0.17, most: 6 } as const;

export function porchSpan({ from, to, entrance, rows }: Pick<WallSide, "from" | "to" | "entrance" | "rows">, ring: Building["ring"], look: PorchLook | undefined, ends: readonly [number, number] = [0, 1]): Stretch & Readonly<{ front: number }> {
  const { length, at } = wallFrame(from, to);
  const middle = entrance?.along ?? doorMiddle(rows) ?? length / 2;
  if (look === "portico") return { left: middle - PORTICO.wide / 2, right: middle + PORTICO.wide / 2, front: PORTICO.depth };
  if (look === undefined || !FULL_WIDTH.includes(look)) {
    const width = Math.min(PORCH.widest, length);
    return { left: (length - width) / 2, right: (length + width) / 2, front: PORCH.depth };
  }
  const [originX, , originZ] = at(0, 0, 0);
  const [rightX, , rightZ] = at(1, 0, 0);
  const [outX, , outZ] = at(0, 0, 1);
  const corners = ring.map(([x, z]) => ({
    along: (x - originX) * (rightX - originX) + (z - originZ) * (rightZ - originZ),
    out: (x - originX) * (outX - originX) + (z - originZ) * (outZ - originZ),
  })).filter(({ out }) => Math.abs(out) < FRONT_PLANE);
  const alongs = corners.map(({ along }) => along);
  const [left, right] = [Math.min(0, ...alongs), Math.max(length, ...alongs)];
  return { left: left + ends[0] * (right - left), right: left + ends[1] * (right - left), front: Math.max(0, ...corners.map(({ out }) => out)) + DEEP_PORCH };
}

type PorchSite = Readonly<{ frame: SidedFrame; floor: number; wallTop: number; side: WallSide; ring: Building["ring"]; isNear: boolean }>;

export function writePorch(writers: Writers, recipe: Recipe, { frame, floor, wallTop, side, ring, isNear }: PorchSite): void {
  const span = porchSpan(side, ring, recipe.porch, recipe.porchEnds);
  const { left, right, front } = span;
  const high = recipe.porchMeters ?? PORCH.high;
  if (right - left < PORCH.narrowest || wallTop < floor + high + PORCH.rise) return;
  const trim = tintOf(recipe.trim);
  const box = (part: BoxSpan, tint: Tint = trim): void => writeBox(writers.paint, frame, part, tint);
  const [deck, beam] = [floor + 0.12, floor + high];
  const post = recipe.porch === "portico" ? PORTICO.column : PORCH.post;
  writeBox(writers.concrete, frame, { left, right, bottom: floor - 1.5, top: deck, back: 0, front }, DECK_TINT);
  const door = doorAlong(side, span, recipe) ?? frame.length / 2;
  if (recipe.porch === "tapered" || recipe.porch === "enclosed") {
    const write = recipe.porch === "tapered" ? writeTaperedPorch : writeEnclosedPorch;
    write(writers, frame, { span, door, foot: floor - 1.5, deck, beam, trim, wall: recipe.wall, wallTint: tintOf(recipe.tint), tint: recipe.porchTint === undefined ? undefined : tintOf(recipe.porchTint) });
    return writeSteps(writers, frame, { middle: door, front, deck });
  }
  box({ left, right, bottom: beam - 0.22, top: beam, back: front - 0.16, front });
  if (recipe.porch === "piers") writePiers(writers, frame, { span, door, foot: floor - 1.5, deck, beam: beam - 0.22, trim, tint: recipe.porchTint === undefined ? undefined : tintOf(recipe.porchTint), hasRailing: recipe.hasPorchRailing !== false, isNear });
  else for (const along of postsAlong(span, post, recipe.porch)) box({ left: along, right: along + post, bottom: deck, top: beam - 0.22, back: front - post, front });
  if (recipe.porch !== undefined) writeSteps(writers, frame, { middle: door, front, deck });
  if (recipe.porch !== "balcony" && recipe.porch !== "piers" && recipe.porch !== "portico") return writeLeanTo(writers, frame, { span, low: beam, trim });
  box({ left: left - PORCH.over, right: right + PORCH.over, bottom: beam, top: beam + 2 * PORCH.thick, back: 0, front: front + PORCH.over });
  if (recipe.hasPorchRailing !== false) writeRailing(writers, frame, { span, floor: beam + 2 * PORCH.thick, trim, isNear });
}

function doorAlong({ entrance, rows }: WallSide, { left, right }: Stretch, { porch, doorAt }: Recipe): number | undefined {
  if (porch === "enclosed" && doorAt !== undefined) return left + doorAt * (right - left);
  return entrance?.along ?? doorMiddle(rows);
}

function doorMiddle(rows: WallSide["rows"]): number | undefined {
  const door = rows.flatMap(({ openings }) => openings).find(({ kind }) => kind === "door");
  return door === undefined ? undefined : (door.left + door.right) / 2;
}

function postsAlong({ left, right }: Stretch, post: number, look: PorchLook | undefined): number[] {
  if (look === "portico") return [left, left + 1.7 * post, right - 2.7 * post, right - post];
  const count = Math.max(2, Math.round((right - left) / PORCH.spacing) + 1);
  return Array.from({ length: count }, (_, index) => left + ((right - left - post) * index) / (count - 1));
}

function writeSteps(writers: Writers, frame: SidedFrame, { middle, front, deck }: Readonly<{ middle: number; front: number; deck: number }>): void {
  for (let step = 1; step <= STEPS.most; step++) {
    const top = deck - step * STEPS.high;
    writeBox(writers.concrete, frame, { left: middle - STEPS.wide / 2, right: middle + STEPS.wide / 2, bottom: top - 0.6, top, back: front, front: front + step * STEPS.deep }, DECK_TINT);
  }
}

type Railing = Readonly<{ span: Stretch & Readonly<{ front: number }>; floor: number; trim: Tint; isNear: boolean }>;

function writeRailing(writers: Writers, frame: SidedFrame, { span: { left, right, front }, floor, trim, isNear }: Railing): void {
  const { high, bar, post, spacing, baluster } = RAILING;
  const box = (part: BoxSpan): void => writeBox(writers.paint, frame, part, trim);
  const top = floor + high;
  for (const [bottom, upper] of [[top - bar, top], [floor + 0.1, floor + 0.1 + bar]] as const) {
    box({ left, right, bottom, top: upper, back: front - bar, front });
    for (const along of [left, right - bar]) box({ left: along, right: along + bar, bottom, top: upper, back: 0, front });
  }
  const posts = Math.max(2, Math.round((right - left) / 3.4) + 1);
  for (let index = 0; index < posts; index++) {
    const along = left + ((right - left - post) * index) / (posts - 1);
    box({ left: along, right: along + post, bottom: floor, top: top + 0.12, back: front - post, front });
  }
  if (!isNear) return;
  for (let along = left + spacing; along < right - spacing / 2; along += spacing) box({ left: along, right: along + baluster, bottom: floor + 0.1, top: top - bar, back: front - baluster - 0.01, front: front - 0.01 });
}

function writeLeanTo(writers: Writers, { at }: SidedFrame, { span: { left, right, front }, low, trim }: Readonly<{ span: Stretch & Readonly<{ front: number }>; low: number; trim: Tint }>): void {
  const [high, out] = [low + PORCH.rise, front + PORCH.over];
  const [west, east] = [left - PORCH.over, right + PORCH.over];
  writers.shingle.quad([at(west, low + PORCH.thick, out), at(east, low + PORCH.thick, out), at(east, high + PORCH.thick, 0), at(west, high + PORCH.thick, 0)], tintOf(SHINGLES), [west, 0, east, out]);
  writers.paint.quad([at(west, high, 0), at(east, high, 0), at(east, low, out), at(west, low, out)], shaded(trim, 0.8));
  writers.paint.quad([at(west, low, out), at(east, low, out), at(east, low + PORCH.thick, out), at(west, low + PORCH.thick, out)], trim);
  writers.paint.quad([at(west, low, 0), at(west, low, out), at(west, low + PORCH.thick, out), at(west, high + PORCH.thick, 0)], trim);
  writers.paint.quad([at(east, low, out), at(east, low, 0), at(east, high + PORCH.thick, 0), at(east, low + PORCH.thick, out)], trim);
}
