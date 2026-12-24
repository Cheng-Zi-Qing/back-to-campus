export type LowerWall = Readonly<{ tint: string; meters: number; isGrooved?: boolean }>;
export type WallRect = Readonly<{ left: number; right: number; bottom: number; top: number }>;
const GROOVE = { every: 0.56, high: 0.055 } as const;

export function splitAtLine(rect: WallRect, line: number): readonly (WallRect & Readonly<{ isLower: boolean }>)[] {
  if (rect.top <= line) return [{ ...rect, isLower: true }];
  if (rect.bottom >= line) return [{ ...rect, isLower: false }];
  return [{ ...rect, top: line, isLower: true }, { ...rect, bottom: line, isLower: false }];
}

export function groovesOf({ left, right, bottom, top }: WallRect, line: number): readonly WallRect[] {
  const count = Math.max(0, Math.ceil((line - bottom) / GROOVE.every));
  return Array.from({ length: count }, (_, index) => line - (index + 1) * GROOVE.every)
    .filter((level) => level >= bottom && level + GROOVE.high <= top)
    .map((level) => ({ left, right, bottom: level, top: level + GROOVE.high }));
}
