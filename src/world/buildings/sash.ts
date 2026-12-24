import { windowUv } from "../../architecture/windowRooms";
import { tintOf, writeBox } from "./meshWriter";
import type { Frame, Tint, Writers } from "./meshWriter";

export type SashGroup = Readonly<{ middle: number; width: number; bottom: number; top: number; out: number; count: number; trim: Tint }>;

const GLASS = tintOf("#26313a");
const CASING = { wide: 0.1, front: 0.05 } as const;
const RAIL = 0.05;
const GLASS_OUT = 0.015;

export function writeSashes(writers: Writers, frame: Frame, { middle, width, bottom, top, out, count, trim }: SashGroup): void {
  const pane = width / count;
  const box = (left: number, right: number, [low, high]: readonly [number, number]): void => writeBox(writers.paint, frame, { left, right, bottom: low, top: high, back: out, front: out + CASING.front }, trim);
  const [left, right] = [middle - width / 2, middle + width / 2];
  const glassAt = out + GLASS_OUT;
  for (let index = 0; index < count; index++) {
    const [from, to] = [left + index * pane, left + (index + 1) * pane];
    writers.glass.quad([frame.at(from, bottom, glassAt), frame.at(to, bottom, glassAt), frame.at(to, top, glassAt), frame.at(from, top, glassAt)], GLASS, windowUv(frame.at((from + to) / 2, top, out)));
    if (index > 0) box(from - CASING.wide / 2, from + CASING.wide / 2, [bottom, top]);
  }
  const sash = (bottom + top) / 2;
  box(left, right, [sash - RAIL / 2, sash + RAIL / 2]);
  for (const edge of [left - CASING.wide, right]) box(edge, edge + CASING.wide, [bottom, top]);
  for (const level of [bottom - CASING.wide, top]) box(left - CASING.wide, right + CASING.wide, [level, level + CASING.wide]);
}
