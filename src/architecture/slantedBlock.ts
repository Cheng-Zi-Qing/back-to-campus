import { addPlane } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type Slope = Readonly<{ at: PlanPoint; height: number; rise: PlanPoint }>;
export type SlantedBlock = Readonly<{ outline: readonly PlanPoint[]; foot: number; slopes: readonly Slope[]; wall: FacadeMaterial; roof: FacadeMaterial }>;

const LEAST_CORNERS = 3;
const TOUCHING = 1e-9;
const SLIVER = 1e-6;

const heightOn = ({ at, height, rise }: Slope, { x, z }: PlanPoint): number => height + rise.x * (x - at.x) + rise.z * (z - at.z);
export const heightUnder = (slopes: readonly Slope[]) => (spot: PlanPoint): number => Math.min(...slopes.map((slope) => heightOn(slope, spot)));

export const flatAt = (height: number): readonly Slope[] => [{ at: { x: 0, z: 0 }, height, rise: { x: 0, z: 0 } }];

export function addSlantedBlock(kit: Kit, { outline, foot, slopes, wall, roof }: SlantedBlock): void {
  const topAt = heightUnder(slopes);
  const walk = signedArea(outline) > 0 ? outline : outline.toReversed();
  const corners = walk.flatMap((from, index) => withBreaks(from, walk[(index + 1) % walk.length] ?? from, slopes));
  kit.add(wall, quadsGeometry(corners.map((from, index) => {
    const to = corners[(index + 1) % corners.length] ?? from;
    return [[to.x, foot, to.z], [from.x, foot, from.z], [from.x, topAt(from), from.z], [to.x, topAt(to), to.z]] as const;
  })));
  slopes.forEach((slope, own) => {
    const facet = slopes.reduce((left, other, index) => (index === own ? left : clip(left, (spot) => heightOn(other, spot) - heightOn(slope, spot) + (index < own ? -TOUCHING : TOUCHING))), walk);
    if (facet.length >= LEAST_CORNERS && Math.abs(signedArea(facet)) > SLIVER) addPlane(kit, { outline: facet, height: (spot) => heightOn(slope, spot), material: roof, facing: "up" });
  });
}

const signedArea = (outline: readonly PlanPoint[]): number => outline.reduce((sum, { x, z }, index) => {
  const next = outline[(index + 1) % outline.length] ?? { x, z };
  return sum + (x * next.z - next.x * z) / 2;
}, 0);

const between = (from: PlanPoint, to: PlanPoint, share: number): PlanPoint => ({ x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share });

function withBreaks(from: PlanPoint, to: PlanPoint, slopes: readonly Slope[]): readonly PlanPoint[] {
  const shares = slopes.flatMap((a, index) => slopes.slice(index + 1).map((b) => {
    const [start, end] = [heightOn(a, from) - heightOn(b, from), heightOn(a, to) - heightOn(b, to)];
    return start * end < 0 ? start / (start - end) : 0;
  })).filter((share) => share > 0 && share < 1);
  return [from, ...shares.toSorted((a, b) => a - b).map((share) => between(from, to, share))];
}

function clip(outline: readonly PlanPoint[], roomAt: (spot: PlanPoint) => number): readonly PlanPoint[] {
  return outline.flatMap((from, index) => {
    const to = outline[(index + 1) % outline.length] ?? from;
    const [start, end] = [roomAt(from), roomAt(to)];
    const crossing = start * end < 0 ? [between(from, to, start / (start - end))] : [];
    return start >= 0 ? [from, ...crossing] : crossing;
  });
}
