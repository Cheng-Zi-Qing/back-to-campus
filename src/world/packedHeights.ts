export function unpackHeights(packed: Uint8Array, columns: number): Int16Array {
  const cells = packed.length / 2;
  const levels = new Int16Array(cells);
  for (let index = 0; index < cells; index++) {
    const isFirstColumn = index % columns === 0;
    const isFirstRow = index < columns;
    const step = (packed[index * 2] ?? 0) | ((packed[index * 2 + 1] ?? 0) << 8);
    const left = isFirstColumn ? 0 : levels[index - 1] ?? 0;
    const above = isFirstRow ? 0 : levels[index - columns] ?? 0;
    const corner = isFirstColumn || isFirstRow ? 0 : levels[index - columns - 1] ?? 0;
    levels[index] = step + left + above - corner;
  }
  return levels;
}
