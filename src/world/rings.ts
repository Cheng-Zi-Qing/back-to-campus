import { requirePresent } from "../invariant";
import type { PlanPoint } from "../architecture/parts";

export type Ring = readonly (readonly [number, number])[];
const STRAIGHT_SINE = 0.03;

export function isInsideRing(ring: Ring, x: number, z: number): boolean {
  let isInside = false;
  let previous = ring[ring.length - 1];
  for (const point of ring) {
    if (previous === undefined) return false;
    const [x0, z0] = previous;
    const [x1, z1] = point;
    if (z1 > z !== z0 > z && x < ((x0 - x1) * (z - z1)) / (z0 - z1) + x1) isInside = !isInside;
    previous = point;
  }
  return isInside;
}

export function insideAlong(ring: Ring, z: number): (x: number) => boolean {
  const crossings = ring.flatMap(([x1, z1], index) => {
    const [x0, z0] = requirePresent(ring.at(index - 1), "previous ring point");
    return z1 > z !== z0 > z ? [((x0 - x1) * (z - z1)) / (z0 - z1) + x1] : [];
  });
  return (x) => crossings.filter((crossing) => x < crossing).length % 2 === 1;
}

export type Reach = Readonly<{ west: number; east: number; north: number; south: number }>;

export function reachOf(points: Ring, margin = 0): Reach {
  const [xs, zs] = [points.map(([x]) => x), points.map(([, z]) => z)];
  return { west: Math.min(...xs) - margin, east: Math.max(...xs) + margin, north: Math.min(...zs) - margin, south: Math.max(...zs) + margin };
}

export const touches = (a: Reach, b: Reach): boolean => a.west <= b.east && b.west <= a.east && a.north <= b.south && b.north <= a.south;

export function middleOf(ring: Ring): Readonly<{ x: number; z: number; reach: number }> {
  const { west, east, north, south } = reachOf(ring);
  return { x: (west + east) / 2, z: (north + south) / 2, reach: Math.hypot(east - west, south - north) / 2 };
}

export function longEdges(ring: Ring): PlanPoint[] {
  return ring
    .filter(([x, z], index) => {
      const [beforeX, beforeZ] = requirePresent(ring.at(index - 1), "previous ring point");
      const [afterX, afterZ] = requirePresent(ring[(index + 1) % ring.length], "next ring point");
      const [ax, az, bx, bz] = [x - beforeX, z - beforeZ, afterX - x, afterZ - z];
      return Math.abs(ax * bz - az * bx) > STRAIGHT_SINE * Math.hypot(ax, az) * Math.hypot(bx, bz);
    })
    .map(([x, z]) => ({ x, z }));
}

export function placeAlong(points: Ring, { spacing, offset }: Readonly<{ spacing: number; offset: number }>): PlanPoint[] {
  const placed: PlanPoint[] = [];
  let untilNext = spacing / 2;
  points.slice(1).forEach(([x1, z1], index) => {
    const [x0, z0] = requirePresent(points[index], "path point");
    const length = Math.hypot(x1 - x0, z1 - z0);
    const [alongX, alongZ] = [(x1 - x0) / length, (z1 - z0) / length];
    let walked = untilNext;
    while (walked <= length) {
      const side = placed.length % 2 === 0 ? offset : -offset;
      placed.push({ x: x0 + alongX * walked - alongZ * side, z: z0 + alongZ * walked + alongX * side });
      walked += spacing;
    }
    untilNext = walked - length;
  });
  return placed;
}
