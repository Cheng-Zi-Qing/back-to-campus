import type { Building } from "../mapPackage";
import { insideAlong } from "../rings";

export type RoofRect = Readonly<{ x: number; z: number; alongX: number; alongZ: number; length: number; width: number }>;
type CellRect = Readonly<{ left: number; top: number; right: number; bottom: number }>;
type Mask = Readonly<{ columns: number; rows: number; isFilled: (column: number, row: number) => boolean }>;

const CELL = 0.5;
const SMALLEST_SIDE = 4;
const ENOUGH_COVERED = 0.97;
const MOST_RECTS = 6;

export function coverWithRects(ring: Building["ring"]): RoofRect[] {
  const [alongX, alongZ] = mainDirection(ring);
  const turned = ring.map(([x, z]) => [x * alongX + z * alongZ, z * alongX - x * alongZ] as const);
  const [us, vs] = [turned.map(([u]) => u), turned.map(([, v]) => v)];
  const [west, north] = [Math.min(...us), Math.min(...vs)];
  const [columns, rows] = [Math.max(1, Math.round((Math.max(...us) - west) / CELL)), Math.max(1, Math.round((Math.max(...vs) - north) / CELL))];
  const filled = Array.from({ length: rows }, (_, row) => insideAlong(turned, north + (row + 0.5) * CELL)).flatMap((isInside) =>
    Array.from({ length: columns }, (_, column) => isInside(west + (column + 0.5) * CELL)));
  const mask: Mask = { columns, rows, isFilled: (column, row) => column >= 0 && column < columns && row >= 0 && row < rows && filled[row * columns + column] === true };
  const total = filled.filter(Boolean).length;
  return pickRects(mask, total).map(({ left, top, right, bottom }) => {
    const [u, v] = [west + ((left + right) / 2) * CELL, north + ((top + bottom) / 2) * CELL];
    const [across, down] = [(right - left) * CELL, (bottom - top) * CELL];
    const center = { x: u * alongX - v * alongZ, z: u * alongZ + v * alongX };
    return across >= down
      ? { ...center, alongX, alongZ, length: across, width: down }
      : { ...center, alongX: -alongZ, alongZ: alongX, length: down, width: across };
  });
}

function mainDirection(ring: Building["ring"]): readonly [number, number] {
  const longest = ring.reduce((best, [x, z], index) => {
    const [nextX = x, nextZ = z] = ring[(index + 1) % ring.length] ?? [];
    const length = Math.hypot(nextX - x, nextZ - z);
    return length > best.length ? { length, x: (nextX - x) / length, z: (nextZ - z) / length } : best;
  }, { length: 0, x: 1, z: 0 });
  return [longest.x, longest.z];
}

function pickRects(mask: Mask, total: number): CellRect[] {
  const covered = new Set<number>();
  const rects: CellRect[] = [];
  while (rects.length < MOST_RECTS && covered.size < total * ENOUGH_COVERED) {
    const fresh: Mask = { ...mask, isFilled: (column, row) => mask.isFilled(column, row) && !covered.has(row * mask.columns + column) };
    const core = largestRect(fresh);
    if (core === null) break;
    const rect = grown(core, mask);
    for (let row = rect.top; row < rect.bottom; row++) for (let column = rect.left; column < rect.right; column++) covered.add(row * mask.columns + column);
    if (rects.length === 0 || Math.min(rect.right - rect.left, rect.bottom - rect.top) * CELL >= SMALLEST_SIDE) rects.push(rect);
  }
  return rects;
}

function largestRect({ columns, rows, isFilled }: Mask): CellRect | null {
  const heights = new Array<number>(columns).fill(0);
  let best: CellRect | null = null;
  let bestArea = 0;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) heights[column] = isFilled(column, row) ? (heights[column] ?? 0) + 1 : 0;
    for (let left = 0; left < columns; left++) {
      let height = heights[left] ?? 0;
      for (let right = left; right < columns && height > 0; right++) {
        height = Math.min(height, heights[right] ?? 0);
        if (height * (columns - left) <= bestArea) break;
        const area = height * (right - left + 1);
        if (area > bestArea) {
          bestArea = area;
          best = { left, right: right + 1, top: row + 1 - height, bottom: row + 1 };
        }
      }
    }
  }
  return best;
}

function grown(rect: CellRect, mask: Mask): CellRect {
  const isColumnFull = (column: number): boolean => every(rect.top, rect.bottom, (row) => mask.isFilled(column, row));
  let { left, right } = rect;
  while (isColumnFull(left - 1)) left--;
  while (isColumnFull(right)) right++;
  const isRowFull = (row: number): boolean => every(left, right, (column) => mask.isFilled(column, row));
  let { top, bottom } = rect;
  while (isRowFull(top - 1)) top--;
  while (isRowFull(bottom)) bottom++;
  return { left, right, top, bottom };
}

function every(from: number, to: number, holds: (value: number) => boolean): boolean {
  for (let value = from; value < to; value++) if (!holds(value)) return false;
  return true;
}
