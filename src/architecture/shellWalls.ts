import type { Ring } from "../world/rings";
import type { PlanPoint } from "./parts";

export type ShellDoor = PlanPoint & Readonly<{ half: number }>;
export type Shell = Readonly<{ path: readonly PlanPoint[]; isClosed: boolean; doors?: readonly ShellDoor[]; thick?: number }>;

const THICK = 0.3;
const NEAR_WALL = 0.8;
const SHORTEST = 0.05;

export function shellWalls({ path, isClosed, doors = [], thick = THICK }: Shell): readonly Ring[] {
  const starts = isClosed ? path : path.slice(0, -1);
  return starts.flatMap((start, index) => {
    const end = path[(index + 1) % path.length] ?? start;
    const long = Math.hypot(end.x - start.x, end.z - start.z);
    if (long === 0) return [];
    const [alongX, alongZ] = [(end.x - start.x) / long, (end.z - start.z) / long];
    const gaps = doors.flatMap(({ x, z, half }) => {
      const [toX, toZ] = [x - start.x, z - start.z];
      const [at, off] = [toX * alongX + toZ * alongZ, Math.abs(toZ * alongX - toX * alongZ)];
      return off < NEAR_WALL && at > 0 && at < long ? [{ at, half }] : [];
    }).toSorted((one, other) => one.at - other.at);
    const stops = [0, ...gaps.flatMap(({ at, half }) => [at - half, at + half]), long];
    const spot = (at: number, deep: number): readonly [number, number] => [start.x + alongX * at - alongZ * deep, start.z + alongZ * at + alongX * deep];
    return Array.from({ length: stops.length / 2 }, (_, piece) => [stops[2 * piece] ?? 0, stops[2 * piece + 1] ?? long] as const)
      .filter(([from, to]) => to - from > SHORTEST)
      .map(([from, to]): Ring => [spot(from, 0), spot(to, 0), spot(to, thick), spot(from, thick)]);
  });
}
