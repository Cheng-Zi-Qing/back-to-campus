import type { BufferGeometry } from "three";
import { quadsGeometry } from "./parts";

export type CrossGable = Readonly<{ half: number; foot: number; corner: number; top: number }>;
type Spot = readonly [x: number, y: number, z: number];
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const between = (from: Spot, to: Spot): Spot => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];

export function crossGableGeometry({ half, foot, corner, top }: CrossGable): BufferGeometry {
  const middle: Spot = [0, top, 0];
  return quadsGeometry(SIDES.flatMap(([x, z]) => {
    const at = (aside: number, height: number): Spot => [half * (x - z * aside), height, half * (z + x * aside)];
    const [left, right, ridge] = [at(1, corner), at(-1, corner), at(0, top)];
    return [
      [left, between(ridge, left), ridge, middle],
      [ridge, between(right, ridge), right, middle],
      [at(1, foot), at(0, foot), ridge, left],
      [at(0, foot), at(-1, foot), right, ridge],
    ] as const;
  }));
}
