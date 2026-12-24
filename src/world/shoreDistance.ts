import type { HeightGrid } from "./heightGrid";

export type ShoreDistance = Readonly<{ columns: number; rows: number; meters: Float32Array }>;

const CELL_CENTER = 0.5;
const DIAGONAL = Math.SQRT2;

export function measureShoreDistance({ area, heightAt }: HeightGrid, waterLevel: number, farthest: number): ShoreDistance {
  const [columns, rows] = [area.east - area.west, area.south - area.north];
  const meters = new Float32Array(columns * rows);
  for (let index = 0; index < meters.length; index++) {
    const [x, z] = [area.west + (index % columns) + CELL_CENTER, area.north + Math.floor(index / columns) + CELL_CENTER];
    meters[index] = heightAt(x, z) < waterLevel ? farthest : 0;
  }
  const at = (column: number, row: number): number => (column < 0 || row < 0 || column >= columns || row >= rows ? farthest : (meters[row * columns + column] ?? farthest));
  const settle = (column: number, row: number, back: number): void => {
    const index = row * columns + column;
    meters[index] = Math.min(meters[index] ?? 0, at(column - back, row) + 1, at(column, row - back) + 1, at(column - back, row - back) + DIAGONAL, at(column + back, row - back) + DIAGONAL);
  };
  for (let index = 0; index < meters.length; index++) settle(index % columns, Math.floor(index / columns), 1);
  for (let index = meters.length - 1; index >= 0; index--) settle(index % columns, Math.floor(index / columns), -1);
  return { columns, rows, meters };
}

export type OpenWaterRule = Readonly<{ openMeters: number; channelHalfWidth: number }>;

export function findOpenWater({ columns, rows, meters }: ShoreDistance, { openMeters, channelHalfWidth }: OpenWaterRule): Uint8Array {
  const open = new Uint8Array(meters.length);
  const spread = (from: readonly number[], shallowest: number): number[] => {
    const reached: number[] = [];
    const visit = (index: number): void => {
      if (open[index] === 1 || (meters[index] ?? 0) <= shallowest) return;
      open[index] = 1;
      reached.push(index);
    };
    for (const index of from) {
      const column = index % columns;
      if (column > 0) visit(index - 1);
      if (column < columns - 1) visit(index + 1);
      if (index >= columns) visit(index - columns);
      if (index < columns * (rows - 1)) visit(index + columns);
    }
    return reached;
  };
  const seeds: number[] = [];
  meters.forEach((meter, index) => {
    if (meter >= openMeters) seeds.push(index);
  });
  for (const index of seeds) open[index] = 1;
  for (let edge = seeds; edge.length > 0; ) edge = spread(edge, channelHalfWidth);
  let shoreward = Array.from(open.keys()).filter((index) => open[index] === 1);
  for (let step = 0; step < channelHalfWidth * 2; step++) shoreward = spread(shoreward, 0);
  return open;
}
