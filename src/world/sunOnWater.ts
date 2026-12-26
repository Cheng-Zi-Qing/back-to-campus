import type { Direction } from "../sunset/sunDirection";
import type { HeightGrid } from "./heightGrid";
import type { Area, Building, MapSummary } from "./mapPackage";
import { insideAlong, reachOf } from "./rings";

const CELL_METERS = 2;
const CROWN_SHARE = 0.85;
const CROWN_ROUNDNESS = 0.35;
const SOFT_EDGE_METERS = 1.2;
const FULL = 255;

export type Skyline = Readonly<{ area: Area; columns: number; rows: number; tops: Float32Array }>;

export function measureSkyline({ buildings, trees }: Pick<MapSummary, "buildings" | "trees">, { area, heightAt }: HeightGrid): Skyline {
  const [columns, rows] = [Math.ceil((area.east - area.west) / CELL_METERS), Math.ceil((area.south - area.north) / CELL_METERS)];
  const placeOf = (cell: number, start: number): number => start + (cell + 0.5) * CELL_METERS;
  const tops = Float32Array.from({ length: columns * rows }, (_, cell) => heightAt(placeOf(cell % columns, area.west), placeOf(Math.floor(cell / columns), area.north)));
  const raise = (reach: Area, topAt: (x: number, z: number) => number): void => {
    const cells = (from: number, to: number, start: number, count: number): readonly [number, number] => [Math.max(0, Math.floor((from - start) / CELL_METERS)), Math.min(count - 1, Math.floor((to - start) / CELL_METERS))];
    const [west, east] = cells(reach.west, reach.east, area.west, columns);
    const [north, south] = cells(reach.north, reach.south, area.north, rows);
    for (let row = north; row <= south; row++) {
      for (let column = west; column <= east; column++) {
        const cell = row * columns + column;
        tops[cell] = Math.max(tops[cell] ?? 0, topAt(placeOf(column, area.west), placeOf(row, area.north)));
      }
    }
  };
  for (const building of buildings) raise(reachOf(building.ring), roofOver(building));
  for (const { x, z, height, crownRadius } of trees) {
    const foot = heightAt(x, z);
    raise({ west: x - crownRadius, east: x + crownRadius, north: z - crownRadius, south: z + crownRadius }, (px, pz) => {
      const out = Math.hypot(px - x, pz - z) / (crownRadius * CROWN_SHARE);
      return out > 1 ? -Infinity : foot + height * (1 - CROWN_ROUNDNESS * out * out);
    });
  }
  return { area, columns, rows, tops };
}

function roofOver({ ring, eaves }: Building): (x: number, z: number) => number {
  const known = new Map<number, (x: number) => boolean>();
  return (x, z) => {
    const isInside = known.get(z) ?? insideAlong(ring, z);
    known.set(z, isInside);
    return isInside(x) ? eaves : -Infinity;
  };
}

export function sunReach({ columns, rows, tops }: Skyline, sun: Direction, waterLevel: number): Uint8Array<ArrayBuffer> {
  const runsAcross = Math.abs(sun.x) > Math.abs(sun.z);
  const [major, minor] = runsAcross ? [sun.x, sun.z] : [sun.z, sun.x];
  const [lines, width] = runsAcross ? [columns, rows] : [rows, columns];
  const cellAt = (line: number, spot: number): number => (runsAcross ? spot * columns + line : line * columns + spot);
  const toward = major > 0 ? 1 : -1;
  const drift = minor / Math.abs(major);
  const drop = (sun.y / Math.abs(major)) * CELL_METERS;
  const shade = new Float32Array(tops.length).fill(-Infinity);
  const blockedTo = (line: number, spot: number): number => {
    if (spot < 0 || spot >= width) return -Infinity;
    const cell = cellAt(line, spot);
    return Math.max(shade[cell] ?? -Infinity, tops[cell] ?? -Infinity);
  };
  for (let step = 1; step < lines; step++) {
    const line = toward > 0 ? lines - 1 - step : step;
    for (let spot = 0; spot < width; spot++) {
      const from = Math.floor(spot + drift);
      const share = spot + drift - from;
      const [near, far] = [blockedTo(line + toward, from), blockedTo(line + toward, from + 1)];
      const blocked = near === -Infinity || far === -Infinity ? Math.max(near, far) : near * (1 - share) + far * share;
      shade[cellAt(line, spot)] = blocked - drop;
    }
  }
  return Uint8Array.from(shade, (height) => Math.round(FULL * Math.min(1, Math.max(0, (waterLevel - height) / SOFT_EDGE_METERS + 0.5))));
}
