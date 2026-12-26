import type { Ring } from "../world/rings";

export type Segment = readonly [Ring[number], Ring[number]];
export type SegmentGrid = Readonly<{ near: (segment: Segment, margin: number) => readonly Segment[] }>;

const CELL = 16;

export function gridOfSegments(paths: readonly Ring[]): SegmentGrid {
  const cells = new Map<string, Segment[]>();
  for (const points of paths) {
    for (const [index, to] of points.entries()) {
      const from = points[index - 1];
      if (from === undefined) continue;
      const segment: Segment = [from, to];
      for (const key of cellsOf(segment, 0)) {
        const cell = cells.get(key);
        if (cell === undefined) cells.set(key, [segment]);
        else cell.push(segment);
      }
    }
  }
  return { near: (segment, margin) => [...new Set(cellsOf(segment, margin).flatMap((key) => cells.get(key) ?? []))] };
}

const span = (from: number, to: number, margin: number): number[] => {
  const [first, last] = [Math.floor((Math.min(from, to) - margin) / CELL), Math.floor((Math.max(from, to) + margin) / CELL)];
  return Array.from({ length: last - first + 1 }, (_, step) => first + step);
};

function cellsOf([[ax, az], [bx, bz]]: Segment, margin: number): string[] {
  const rows = span(az, bz, margin);
  return span(ax, bx, margin).flatMap((column) => rows.map((row) => `${column},${row}`));
}

const sideOf = ([[px, pz], [qx, qz]]: Segment, [x, z]: Ring[number]): number => Math.sign((qx - px) * (z - pz) - (qz - pz) * (x - px));
export const meet = (one: Segment, other: Segment): boolean => sideOf(one, other[0]) !== sideOf(one, other[1]) && sideOf(other, one[0]) !== sideOf(other, one[1]);
