import { InvariantError } from "../invariant";
import type { Area } from "./mapPackage";

export type HeightGrid = Readonly<{ area: Area; heightAt: (x: number, z: number) => number }>;
const CENTIMETERS = 100;

export function createHeightGrid(area: Area, centimeters: Int16Array): HeightGrid {
  const columns = area.east - area.west;
  const rows = area.south - area.north;
  if (centimeters.length !== columns * rows) throw new InvariantError(`Height grid has ${centimeters.length} cells, expected ${columns * rows}`);
  const cell = (column: number, row: number): number =>
    (centimeters[clamp(row, rows - 1) * columns + clamp(column, columns - 1)] ?? 0) / CENTIMETERS;
  return {
    area,
    heightAt: (x, z) => {
      const [u, v] = [x - area.west - 0.5, z - area.north - 0.5];
      const [column, row] = [Math.floor(u), Math.floor(v)];
      const [right, down] = [u - column, v - row];
      const upper = cell(column, row) * (1 - right) + cell(column + 1, row) * right;
      const lower = cell(column, row + 1) * (1 - right) + cell(column + 1, row + 1) * right;
      return upper * (1 - down) + lower * down;
    },
  };
}

const clamp = (value: number, max: number): number => Math.min(max, Math.max(0, value));
