import type { Area } from "./mapPackage";

export type Chunk<Item> = Readonly<{ x: number; z: number; items: readonly Item[] }>;
type Spot = Readonly<{ x: number; z: number }>;

export function groupIntoChunks<Item>(items: readonly Item[], size: number, spotOf: (item: Item) => Spot): Chunk<Item>[] {
  const chunks = new Map<string, Item[]>();
  for (const item of items) {
    const { x, z } = spotOf(item);
    const key = `${Math.floor(x / size)},${Math.floor(z / size)}`;
    const members = chunks.get(key);
    if (members === undefined) chunks.set(key, [item]);
    else members.push(item);
  }
  return [...chunks].map(([key, members]) => {
    const [column = 0, row = 0] = key.split(",").map(Number);
    return { x: (column + 0.5) * size, z: (row + 0.5) * size, items: members };
  });
}

export const reachOfChunk = (size: number): number => size * Math.SQRT1_2;

export function splitArea({ west, east, north, south }: Area, size: number): Area[] {
  const starts = (from: number, to: number): number[] => Array.from({ length: Math.ceil((to - from) / size) }, (_, index) => from + index * size);
  return starts(north, south).flatMap((top) =>
    starts(west, east).map((left) => ({ west: left, east: Math.min(east, left + size), north: top, south: Math.min(south, top + size) })),
  );
}
