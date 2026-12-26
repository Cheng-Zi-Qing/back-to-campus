import type { DeckPoint } from "../world/bridges";
import type { Ring } from "../world/rings";

const SAMPLE = 1;
const TOO_STEEP = 0.9;
const EASED = 0.8;
const LONGEST_LEAD_OUT = 8;
const LEAD = 0.05;

export function easedSlopes(points: Ring, heightAt: (x: number, z: number) => number): DeckPoint[][] {
  const own = sampled(points).map(([x, z]) => ({ x, y: heightAt(x, z), z }));
  const ground = [...ledOut(own, heightAt).toReversed(), ...own, ...ledOut(own.toReversed(), heightAt)];
  if (!ground.some((spot, index) => index > 0 && slopeOf(ground[index - 1] ?? spot, spot) > TOO_STEEP)) return [];
  const forth = ground.reduce<DeckPoint[]>((eased, spot) => [...eased, liftedTo(eased.at(-1), spot)], []);
  const both = forth.reduceRight<DeckPoint[]>((eased, spot) => [liftedTo(eased[0], spot), ...eased], []);
  return runsOf(both.map((spot, index) => ({ spot, isLifted: spot.y - (ground[index]?.y ?? spot.y) > LEAD })));
}

function ledOut([end, inner]: readonly DeckPoint[], heightAt: (x: number, z: number) => number): DeckPoint[] {
  if (end === undefined || inner === undefined) return [];
  const long = apart(inner, end) || 1;
  const spots = Array.from({ length: LONGEST_LEAD_OUT }, (_, step) => ({ x: end.x + ((end.x - inner.x) / long) * (step + 1), z: end.z + ((end.z - inner.z) / long) * (step + 1) }));
  return spots.map(({ x, z }) => ({ x, y: heightAt(x, z), z }));
}

const apart = (a: DeckPoint, b: DeckPoint): number => Math.hypot(a.x - b.x, a.z - b.z);
const slopeOf = (a: DeckPoint, b: DeckPoint): number => Math.abs(a.y - b.y) / Math.max(0.01, apart(a, b));
const liftedTo = (before: DeckPoint | undefined, spot: DeckPoint): DeckPoint => (before === undefined ? spot : { ...spot, y: Math.max(spot.y, before.y - EASED * apart(before, spot)) });

function sampled(points: Ring): Ring[number][] {
  return points.flatMap((to, index) => {
    const from = points[index - 1];
    if (from === undefined) return [to];
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / SAMPLE));
    return Array.from({ length: count }, (_, step) => [from[0] + ((to[0] - from[0]) * (step + 1)) / count, from[1] + ((to[1] - from[1]) * (step + 1)) / count] as const);
  });
}

function runsOf(spots: readonly Readonly<{ spot: DeckPoint; isLifted: boolean }>[]): DeckPoint[][] {
  const isIn = (index: number): boolean => [index - 1, index, index + 1].some((near) => spots[near]?.isLifted === true);
  return spots.reduce<DeckPoint[][]>((runs, { spot }, index) => {
    if (!isIn(index)) return runs;
    if (!isIn(index - 1)) return [...runs, [spot]];
    return [...runs.slice(0, -1), [...(runs.at(-1) ?? []), spot]];
  }, []).filter((run) => run.length > 1);
}
