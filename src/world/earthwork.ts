import { drawnHeight } from "./drawnGround";
import { isInsideRing } from "./rings";
import type { Ring } from "./rings";

type Spot = Readonly<{ x: number; z: number }>;
type HeightAt = (x: number, z: number) => number;
type Standing = Readonly<{ name: string; ring: Ring; foot?: number }>;
export type EarthFault = Readonly<{ kind: "heap" | "bank" | "gap"; name: string; x: number; z: number; rise: number; low?: Spot }>;

const STEP = 2;
const NEAR_WALL = 0.3;
const FAR_FROM_WALL = 3;
const HIGHEST_HEAP = 1.2;
const HIGHEST_BANK = 1.8;
const WIDEST_GAP = 0.05;

type WallSpot = Readonly<{ near: Spot; far: Spot }>;

export function earthFaults(buildings: readonly Standing[], heightAt: HeightAt): EarthFault[] {
  const reaches = buildings.map(({ ring }) => ({ ring, ...reachOf(ring) }));
  const isBuilt = ({ x, z }: Spot): boolean => reaches.some(({ ring, west, east, north, south }) => x > west && x < east && z > north && z < south && isInsideRing(ring, x, z));
  const drawn = drawnHeight(heightAt);
  const height = ({ x, z }: Spot): number => drawn(x, z);
  return buildings.flatMap(({ name, ring, foot }) => {
    const open = wallSpots(ring).filter(({ near, far }) => !isBuilt(near) && !isBuilt(far));
    if (open.length === 0) return [];
    const highestAround = Math.max(...open.map(({ far }) => height(far)));
    const heap = highest(insideSpots(ring), (spot) => height(spot) - highestAround);
    const bank = highest(open, ({ near, far }) => height(near) - height(far));
    const gap = foot === undefined ? null : highest(open, ({ near }) => foot - height(near));
    return [
      ...(gap !== null && gap.rise > WIDEST_GAP ? [{ kind: "gap" as const, name, ...gap.spot.near, rise: gap.rise }] : []),
      ...(heap !== null && heap.rise > HIGHEST_HEAP ? [{ kind: "heap" as const, name, ...heap.spot, rise: heap.rise }] : []),
      ...(bank !== null && bank.rise > HIGHEST_BANK ? [{ kind: "bank" as const, name, ...bank.spot.near, rise: bank.rise, low: bank.spot.far }] : []),
    ];
  });
}

function highest<T>(spots: readonly T[], riseOf: (spot: T) => number): Readonly<{ spot: T; rise: number }> | null {
  return spots.reduce<Readonly<{ spot: T; rise: number }> | null>((best, spot) => {
    const rise = riseOf(spot);
    return best === null || rise > best.rise ? { spot, rise } : best;
  }, null);
}

function reachOf(ring: Ring): Readonly<{ west: number; east: number; north: number; south: number }> {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  return { west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) };
}

function insideSpots(ring: Ring): Spot[] {
  const { west, east, north, south } = reachOf(ring);
  const along = (from: number, to: number): number[] => Array.from({ length: Math.ceil((to - from) / STEP) }, (_, index) => from + (index + 0.5) * STEP);
  return along(north, south).flatMap((z) => along(west, east).map((x) => ({ x, z }))).filter(({ x, z }) => isInsideRing(ring, x, z));
}

function wallSpots(ring: Ring): WallSpot[] {
  return ring.flatMap(([toX, toZ], index) => {
    const [fromX, fromZ] = ring.at(index - 1) ?? [toX, toZ];
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    if (length < STEP) return [];
    const [alongX, alongZ] = [(toX - fromX) / length, (toZ - fromZ) / length];
    const side = isInsideRing(ring, fromX + (alongX * length) / 2 + alongZ * 0.05, fromZ + (alongZ * length) / 2 - alongX * 0.05) ? -1 : 1;
    const out = (distance: number, away: number): Spot => ({ x: fromX + alongX * distance + alongZ * side * away, z: fromZ + alongZ * distance - alongX * side * away });
    return Array.from({ length: Math.floor(length / STEP) }, (_, step) => (step + 0.5) * STEP).map((distance) => ({ near: out(distance, NEAR_WALL), far: out(distance, FAR_FROM_WALL) }));
  });
}
