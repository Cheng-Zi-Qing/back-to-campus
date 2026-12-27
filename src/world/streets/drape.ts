import type { HeightGrid } from "../heightGrid";

export type HeightAt = (x: number, z: number) => number;

export const GROUND_CELL = 2;

export function drapedHeight({ area, heightAt }: HeightGrid): HeightAt {
  return (x, z) => {
    const [column, row] = [Math.floor((x - area.west) / GROUND_CELL), Math.floor((z - area.north) / GROUND_CELL)];
    const [left, top] = [area.west + column * GROUND_CELL, area.north + row * GROUND_CELL];
    const [right, down] = [(x - left) / GROUND_CELL, (z - top) / GROUND_CELL];
    const [topRight, bottomLeft] = [heightAt(left + GROUND_CELL, top), heightAt(left, top + GROUND_CELL)];
    if (right + down <= 1) {
      const corner = heightAt(left, top);
      return corner + (topRight - corner) * right + (bottomLeft - corner) * down;
    }
    const corner = heightAt(left + GROUND_CELL, top + GROUND_CELL);
    return corner + (bottomLeft - corner) * (1 - right) + (topRight - corner) * (1 - down);
  };
}

export const asDrawn = (terrain: HeightGrid): HeightGrid => ({ area: terrain.area, heightAt: drapedHeight(terrain) });
