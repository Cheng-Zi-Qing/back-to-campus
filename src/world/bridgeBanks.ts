import type { DeckPoint } from "./bridges";

type Ground = (x: number, z: number) => number;
type Bank = Readonly<{ width: number; heightAt: Ground }>;

const FARTHEST_REACH = 12;
const STRIDE = 1;
const CLOSE_ENOUGH = 0.25;
const ROAD_FALL = 0.08;
const CLEAR_OF_GROUND = 0.02;
const CLIMB = { tallest: 2, level: 0.12 } as const;
const LIP = { length: 1.2, sunk: 0.06 } as const;
const ACROSS = [-0.5, -0.25, 0, 0.25, 0.5];

export function reachBothBanks(points: readonly DeckPoint[], bank: Bank): DeckPoint[] {
  return [...stepsToBank(points.toReversed(), bank).toReversed(), ...points, ...stepsToBank(points, bank)];
}

export const withSunkenLips = (points: readonly DeckPoint[], bank: Bank): DeckPoint[] =>
  [...lipOf(points.toReversed(), bank), ...points, ...lipOf(points, bank)];

function stepsToBank(points: readonly DeckPoint[], { width, heightAt }: Bank): DeckPoint[] {
  const [inner, end] = [points.at(-2), points.at(-1)];
  if (inner === undefined || end === undefined) return [];
  const length = Math.hypot(end.x - inner.x, end.z - inner.z) || 1;
  const [outX, outZ] = [(end.x - inner.x) / length, (end.z - inner.z) / length];
  const groundAcross = (out: number): number[] =>
    ACROSS.map((share) => heightAt(end.x + outX * out - outZ * width * share, end.z + outZ * out + outX * width * share));
  const isAshore = (out: number): boolean => groundAcross(out).every((ground) => end.y - ground < CLOSE_ENOUGH + out * ROAD_FALL);
  const strides = Array.from({ length: FARTHEST_REACH / STRIDE }, (_, index) => (index + 1) * STRIDE);
  if (isAshore(0)) {
    const highest = (out: number): number => Math.max(...groundAcross(out));
    if (highest(STRIDE) - end.y < CLOSE_ENOUGH) return [];
    const top = strides.find((out) => highest(out + STRIDE) - highest(out) < CLIMB.level);
    if (top === undefined || highest(top) - end.y > CLIMB.tallest) return [];
    return strides.filter((out) => out <= top).map((out) => ({ x: end.x + outX * out, y: Math.max(end.y + ((highest(top) - end.y) * out) / top, highest(out)) + CLEAR_OF_GROUND, z: end.z + outZ * out }));
  }
  const isEven = (out: number): boolean => Math.max(...groundAcross(out)) - Math.min(...groundAcross(out)) < CLOSE_ENOUGH;
  const landing = strides.find((out) => isAshore(out) && isEven(out)) ?? strides.find(isAshore);
  if (landing === undefined) return [];
  const landingHeight = Math.max(...groundAcross(landing)) + CLEAR_OF_GROUND;
  return strides.filter((out) => out <= landing).map((out) => {
    const level = end.y + ((landingHeight - end.y) * out) / landing;
    return { x: end.x + outX * out, y: Math.max(level, Math.max(...groundAcross(out)) + CLEAR_OF_GROUND), z: end.z + outZ * out };
  });
}

function lipOf(points: readonly DeckPoint[], { width, heightAt }: Bank): DeckPoint[] {
  const [inner, end] = [points.at(-2), points.at(-1)];
  if (inner === undefined || end === undefined) return [];
  const length = Math.hypot(end.x - inner.x, end.z - inner.z) || 1;
  const [outX, outZ] = [(end.x - inner.x) / length, (end.z - inner.z) / length];
  const [x, z] = [end.x + outX * LIP.length, end.z + outZ * LIP.length];
  const ground = Math.min(...ACROSS.map((share) => heightAt(x - outZ * width * share, z + outX * width * share)));
  return Math.abs(end.y - ground) < LIP.length / 2 ? [{ x, y: ground - LIP.sunk, z }] : [];
}
