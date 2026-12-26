import { Box3, Vector3 } from "three";
import type { Frustum } from "three";

export type Lawn = Readonly<{ reach: number; across: number }>;
export type LawnView = Readonly<{ eye: Vector3; frustum: Frustum }>;
type Stretch = Readonly<{ from: number; to: number }>;

const STRAY_METERS = 1;
const BELOW_EYE = 400;
const ABOVE_EYE = 40;

const step = (spot: number, across: number): number => Math.min(across - 1, Math.floor(spot * across));

export const tileOf = ([x, z]: readonly [number, number], across: number): number => step(z, across) * across + step(x, across);

export function isTileInSight(tile: number, { reach, across }: Lawn, { eye, frustum }: LawnView): boolean {
  const alongX = stretchesOf(tile % across, { reach, across }, eye.x);
  const alongZ = stretchesOf(Math.floor(tile / across), { reach, across }, eye.z);
  return alongX.some((x) => alongZ.some((z) => {
    if (Math.hypot(gapTo(x), gapTo(z)) > reach) return false;
    const low = new Vector3(eye.x + x.from - STRAY_METERS, eye.y - BELOW_EYE, eye.z + z.from - STRAY_METERS);
    const high = new Vector3(eye.x + x.to + STRAY_METERS, eye.y + ABOVE_EYE, eye.z + z.to + STRAY_METERS);
    return frustum.intersectsBox(new Box3(low, high));
  }));
}

const gapTo = ({ from, to }: Stretch): number => Math.max(0, from, -to);

function stretchesOf(index: number, { reach, across }: Lawn, eye: number): readonly Stretch[] {
  const span = reach * 2;
  const wide = span / across;
  const from = ((((index * wide - eye) % span) + span) % span) - reach;
  const to = from + wide;
  return to <= reach ? [{ from, to }] : [{ from, to: reach }, { from: -reach, to: to - span }];
}
