import type { BoxSpan } from "./meshWriter";

export type CorniceWall = Readonly<{ left: number; right: number; top: number; friezeMeters: number; isFlat: boolean }>;

const FRIEZE_FRONT = 0.14;
const BRACKET = { spacing: 1, wide: 0.12, high: 0.5, front: 0.42 } as const;
const SHELF = { high: 0.34, front: 0.62, wraps: 0.6 } as const;

export function planCornice({ left, right, top, friezeMeters, isFlat }: CorniceWall): BoxSpan[] {
  const frieze = { left: left - FRIEZE_FRONT, right: right + FRIEZE_FRONT, bottom: top - friezeMeters, top, back: 0, front: FRIEZE_FRONT };
  if (!isFlat) return [frieze];
  return [frieze, { left: left - SHELF.wraps, right: right + SHELF.wraps, bottom: top, top: top + SHELF.high, back: 0, front: SHELF.front }];
}

export function planBrackets({ left, right, top }: Pick<CorniceWall, "left" | "right" | "top">): BoxSpan[] {
  const { spacing, wide, high, front } = BRACKET;
  const gaps = Math.max(1, Math.round((right - left - wide) / spacing));
  return Array.from({ length: gaps + 1 }, (_, index) => {
    const from = left + (index * (right - left - wide)) / gaps;
    return { left: from, right: from + wide, bottom: top - high, top, back: FRIEZE_FRONT, front };
  });
}
