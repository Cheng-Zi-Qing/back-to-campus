import type { PlanPoint } from "../../architecture/parts";
import type { Building } from "../mapPackage";
import { wallFrame } from "./meshWriter";
import { compassOf } from "./compass";
import type { Compass } from "./compass";
import type { RoofRect } from "./roofRects";

export type GableLook = Readonly<{ pitch: number; facing?: readonly Compass[] | undefined }>;
type Wall = Readonly<{ from: PlanPoint; to: PlanPoint }>;

const NARROWEST = 5;
const NARROWEST_NAMED = 3.5;
const WIDEST = 14;
const OUTERMOST_WITHIN = 0.5;

export function planProjectingGables(ring: Building["ring"], main: RoofRect, facing?: readonly Compass[]): RoofRect[] {
  return wallsOf(ring).flatMap(({ from, to }) => {
    const { at, length } = wallFrame(from, to);
    if (length < (facing === undefined ? NARROWEST : NARROWEST_NAMED) || length > WIDEST) return [];
    const [x, , z] = at(length / 2, 0, 0);
    const [aheadX, , aheadZ] = at(length / 2, 0, 1);
    const [alongX, alongZ] = [aheadX - x, aheadZ - z];
    const isOutermost = ring.every(([pointX, pointZ]) => (pointX - x) * alongX + (pointZ - z) * alongZ < OUTERMOST_WITHIN);
    if (!isOutermost || facing?.includes(compassOf(alongX, alongZ)) === false) return [];
    const depth = Math.max(length / 2, (x - main.x) * alongX + (z - main.z) * alongZ);
    return [{ x: x - (alongX * depth) / 2, z: z - (alongZ * depth) / 2, alongX, alongZ, length: depth, width: length }];
  });
}

const wallsOf = (ring: Building["ring"]): Wall[] => ring.map(([x, z], index) => {
  const [beforeX = x, beforeZ = z] = ring.at(index - 1) ?? [];
  return { from: { x: beforeX, z: beforeZ }, to: { x, z } };
});
