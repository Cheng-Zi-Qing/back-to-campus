import type { Stretch } from "./massing";
import { tintOf, writeBox } from "./meshWriter";
import type { Frame, Tint, Writer, Writers } from "./meshWriter";

const PIER = { wide: 0.95, past: 0.12, cap: 0.08 } as const;
const HALF_STEPS = 1;
const COLUMN = { radius: 0.115, sides: 10, spacing: 0.4, foot: 0.09, head: 0.13, square: 0.16 } as const;
const RAIL = { bar: 0.07, spacing: 0.17, baluster: 0.05 } as const;
const PIER_TINT = tintOf("#a3907a");

export function pierSpots({ left, right }: Stretch, door: number): readonly Stretch[] {
  const { wide } = PIER;
  const corners = [{ left, right: left + wide }, { left: right - wide, right }] as const;
  const inner = [{ left: door - HALF_STEPS - wide, right: door - HALF_STEPS }, { left: door + HALF_STEPS, right: door + HALF_STEPS + wide }]
    .filter((spot) => spot.left > left + wide && spot.right < right - wide);
  return [corners[0], ...inner, corners[1]];
}

export type PieredPorch = Readonly<{ span: Stretch & Readonly<{ front: number }>; door: number; foot: number; deck: number; beam: number; trim: Tint; tint?: Tint | undefined; hasRailing: boolean; isNear: boolean }>;

export function writePiers(writers: Writers, frame: Frame, { span, door, foot, deck, beam, trim, tint = PIER_TINT, hasRailing, isNear }: PieredPorch): void {
  const spots = pierSpots(span, door);
  const top = deck + PIER.wide;
  const front = span.front + PIER.past;
  spots.forEach((spot, index) => {
    const isCorner = index === 0 || index === spots.length - 1;
    writeBox(writers.stone, frame, { ...spot, bottom: foot, top, back: front - PIER.wide, front }, tint);
    writeBox(writers.concrete, frame, { left: spot.left - 0.04, right: spot.right + 0.04, bottom: top, top: top + PIER.cap, back: front - PIER.wide - 0.04, front: front + 0.04 }, PIER_TINT);
    const [middle, out] = [(spot.left + spot.right) / 2, front - PIER.wide / 2 + COLUMN.spacing / 2];
    const inward = index === 0 ? -1 : 1;
    const pair = [[middle - COLUMN.spacing / 2, out], [middle + COLUMN.spacing / 2, out]] as const;
    const columns = isCorner ? [...pair, [middle + (inward * COLUMN.spacing) / 2, out - COLUMN.spacing] as const] : pair;
    for (const [along, depth] of columns) writeColumn(writers.paint, frame, { along, out: depth, bottom: top + PIER.cap, top: beam, tint: trim });
  });
  if (hasRailing) spots.slice(1).forEach((spot, index) => {
    const [left, right] = [spots[index]?.right ?? spot.left, spot.left];
    if (left < door && right > door) return;
    writeBalusters(writers.paint, frame, { left, right, bottom: deck, top: top - 0.05, front: span.front - 0.1, trim, isNear });
  });
}

type Column = Readonly<{ along: number; out: number; bottom: number; top: number; tint: Tint }>;

function writeColumn(writer: Writer, frame: Frame, { along, out, bottom, top, tint }: Column): void {
  const { radius, sides, foot, head, square } = COLUMN;
  const block = { left: along - square, right: along + square, back: out - square, front: out + square };
  writeBox(writer, frame, { ...block, bottom, top: bottom + foot }, tint);
  writeBox(writer, frame, { ...block, bottom: top - head, top }, tint);
  const spot = (side: number, y: number) => frame.at(along + Math.cos((side / sides) * 2 * Math.PI) * radius, y, out - Math.sin((side / sides) * 2 * Math.PI) * radius);
  for (let side = 0; side < sides; side++) writer.quad([spot(side + 1, bottom + foot), spot(side, bottom + foot), spot(side, top - head), spot(side + 1, top - head)], tint);
}

type Balusters = Readonly<{ left: number; right: number; bottom: number; top: number; front: number; trim: Tint; isNear: boolean }>;

function writeBalusters(writer: Writer, frame: Frame, { left, right, bottom, top, front, trim, isNear }: Balusters): void {
  const { bar, spacing, baluster } = RAIL;
  for (const level of [bottom + 0.08, top - bar]) writeBox(writer, frame, { left, right, bottom: level, top: level + bar, back: front - bar, front }, trim);
  const count = isNear ? Math.floor((right - left) / spacing) : 0;
  for (let index = 1; index < count; index++) {
    const along = left + (index * (right - left)) / count;
    writeBox(writer, frame, { left: along - baluster / 2, right: along + baluster / 2, bottom: bottom + 0.08, top, back: front - 0.06, front: front - 0.01 }, trim);
  }
}
