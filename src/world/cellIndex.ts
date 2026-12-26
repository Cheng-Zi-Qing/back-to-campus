import type { Area } from "./mapPackage";

const CELL_METERS = 16;
const cellOf = (along: number): number => Math.floor(along / CELL_METERS);
const NOTHING: readonly never[] = [];

export function createCellIndex<Item>(items: readonly Item[], areaOf: (item: Item) => Area): (x: number, z: number) => readonly Item[] {
  const rows = new Map<number, Map<number, Item[]>>();
  for (const item of items) {
    const { west, east, north, south } = areaOf(item);
    for (let row = cellOf(north); row <= cellOf(south); row++) {
      const cells = rows.get(row) ?? new Map<number, Item[]>();
      rows.set(row, cells);
      for (let column = cellOf(west); column <= cellOf(east); column++) {
        const cell = cells.get(column);
        if (cell === undefined) cells.set(column, [item]);
        else cell.push(item);
      }
    }
  }
  return (x, z) => rows.get(cellOf(z))?.get(cellOf(x)) ?? NOTHING;
}
