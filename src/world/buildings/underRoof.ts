import type { Mass, WallSide } from "./massing";
import { tintOf, wallFrame } from "./meshWriter";
import type { Writers } from "./meshWriter";
import { roofAbove, roofShapes } from "./pitchedRoof";
import type { RoofAbove } from "./pitchedRoof";
import type { RoofRect } from "./roofRects";

type Reach = Readonly<{ along: number; y: number }>;
export type UnderRoofPart = Readonly<{ from: Reach; to: Reach }>;

const STEP = 0.5;
const LEAST_GAP = 0.03;
const INTO_ROOF = 0.05;

export function planUnderRoof({ roof, top, building }: Mass, { from, to }: WallSide): UnderRoofPart[] {
  if (roof.length === 0) return [];
  const { at, length } = wallFrame(from, to);
  const shapes = roofShapes({ roof, top, building });
  const isAcross = ({ alongX, alongZ }: RoofRect): boolean => Math.abs((to.x - from.x) * alongX + (to.z - from.z) * alongZ) < length * Math.SQRT1_2;
  const highestAt = (along: number): RoofAbove | null => {
    const [x, , z] = at(along, 0, 0);
    return shapes.flatMap((shape) => {
      const above = roofAbove(shape, x, z);
      return above === null ? [] : { ...above, isGableEnd: above.isGableEnd && isAcross(shape.rect) };
    }).reduce<RoofAbove | null>((best, above) => (best === null || above.height > best.height ? above : best), null);
  };
  const steps = Math.max(1, Math.ceil(length / STEP));
  return Array.from({ length: steps }, (_, index): UnderRoofPart | null => {
    const [left, right] = [(index * length) / steps, ((index + 1) * length) / steps];
    const inset = Math.min(0.02, (right - left) / 4);
    const [start, middle, end] = [highestAt(left + inset), highestAt((left + right) / 2), highestAt(right - inset)];
    if (middle === null || middle.isGableEnd || middle.height - top < LEAST_GAP) return null;
    return { from: { along: left, y: Math.max(top, (start ?? middle).height + INTO_ROOF) }, to: { along: right, y: Math.max(top, (end ?? middle).height + INTO_ROOF) } };
  }).flatMap((part) => part ?? []);
}

export function writeUnderRoof(writers: Writers, mass: Mass, side: WallSide): void {
  const { at } = wallFrame(side.from, side.to);
  const { wall, tint } = side.recipe;
  for (const { from, to } of planUnderRoof(mass, side)) {
    writers[wall].quad([at(from.along, mass.top, 0), at(to.along, mass.top, 0), at(to.along, to.y, 0), at(from.along, from.y, 0)], tintOf(tint), [[from.along, mass.top], [to.along, mass.top], [to.along, to.y], [from.along, from.y]]);
  }
}
