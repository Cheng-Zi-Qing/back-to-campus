import type { FacadeMaterial, Kit } from "./facade";
import { offsetPath, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";
import { requirePresent } from "../invariant";

type Corner = readonly [number, number, number];
type Quad = readonly [Corner, Corner, Corner, Corner];
export type Edge = readonly [PlanPoint, PlanPoint];
export type Rake = readonly Readonly<{ share: number; y: number }>[];
export type SeatingBlock = Readonly<{
  front: Edge;
  back: Edge;
  profile: Rake;
  foot: Readonly<{ front: number; sides: number }>;
  walls: readonly [boolean, boolean];
  brick?: FacadeMaterial;
}>;

const ROW_DEEP = 0.8;
const SECTION_WIDE = 9;
const AISLE_WIDE = 1.3;
const BENCH = { from: 0.5, to: 0.86, high: 0.43, thick: 0.07 } as const;
const PARAPET = 1;

const between = (a: PlanPoint, b: PlanPoint, share: number): PlanPoint => ({ x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share });
const lengthOf = ([a, b]: Edge): number => Math.hypot(b.x - a.x, b.z - a.z);
const at = ({ x, z }: PlanPoint, y: number): Corner => [x, y, z];

export function rakeHeight(rake: Rake, share: number): number {
  const index = Math.max(1, rake.findIndex((point) => point.share >= share));
  const [low, high] = [requirePresent(rake[index - 1], "lower rake point"), requirePresent(rake[index], "upper rake point")];
  return low.y + ((high.y - low.y) * (share - low.share)) / (high.share - low.share);
}

export function addSeating(kit: Kit, { front, back, profile, foot, walls, brick = "redBrick" }: SeatingBlock): void {
  const lineAt = (share: number): Edge => [between(front[0], back[0], share), between(front[1], back[1], share)];
  const rows = Math.round(lengthOf([between(...front, 0.5), between(...back, 0.5)]) / ROW_DEEP);
  const stepAt = (row: number): number => rakeHeight(profile, (row + 0.5) / rows);
  const strip = (line: Edge, upper: Edge, [low, high]: readonly [number, number]): Quad => [at(line[0], low), at(line[1], low), at(upper[1], high), at(upper[0], high)];
  const steps = Array.from({ length: rows }, (_, row): Quad[] => {
    const [near, far, level] = [lineAt(row / rows), lineAt((row + 1) / rows), stepAt(row)];
    const riser = row === 0 ? [] : [strip(near, near, [stepAt(row - 1), level])];
    return [...riser, strip(near, far, [level, level])];
  });
  const benches = Array.from({ length: rows }, (_, row): Quad[] => {
    const [near, far, level] = [lineAt((row + BENCH.from) / rows), lineAt((row + BENCH.to) / rows), stepAt(row) + BENCH.high];
    return sectionsOf(lengthOf(near)).flatMap(([left, right]) => {
      const cut = (line: Edge): Edge => [between(...line, left), between(...line, right)];
      return [strip(cut(near), cut(near), [level - BENCH.thick, level]), strip(cut(near), cut(far), [level, level])];
    });
  });
  kit.add("concrete", quadsGeometry(steps.flat()));
  kit.add("lightMetal", quadsGeometry(benches.flat()));
  kit.add(brick, quadsGeometry([strip(front, front, [foot.front, stepAt(0)])]));
  walls.forEach((isWalled, side) => {
    if (isWalled) addEndWall(kit, { from: requirePresent(front[side], "front end"), to: requirePresent(back[side], "back end"), foot: foot.sides, profile, brick });
  });
}

function sectionsOf(width: number): (readonly [number, number])[] {
  const count = Math.max(1, Math.round(width / SECTION_WIDE));
  const half = AISLE_WIDE / 2 / width;
  return Array.from({ length: count }, (_, index) => [index / count + half, (index + 1) / count - half] as const).filter(([left, right]) => right > left);
}

type EndWall = Readonly<{ from: PlanPoint; to: PlanPoint; foot: number; profile: Rake; brick: FacadeMaterial }>;

function addEndWall(kit: Kit, { from, to, foot, profile, brick }: EndWall): void {
  const spans = profile.slice(1).map((upper, index) => [requirePresent(profile[index], "lower rake point"), upper] as const);
  const quads = (lift: number, base: (y: number) => number): Quad[] =>
    spans.map(([low, high]) => {
      const [a, b] = [between(from, to, low.share), between(from, to, high.share)];
      return [at(a, base(low.y)), at(b, base(high.y)), at(b, high.y + lift), at(a, low.y + lift)];
    });
  kit.add(brick, quadsGeometry(quads(PARAPET, () => foot)));
  kit.add("precast", quadsGeometry(quads(PARAPET + 0.25, (y) => y + PARAPET)));
}

export function decksAlong(path: readonly PlanPoint[], { back, front }: Readonly<{ back: number; front: number }>): readonly Readonly<{ front: Edge; back: Edge }>[] {
  const [behind, before] = [offsetPath(path, false, -back), offsetPath(path, false, -front)];
  const edgeOf = (points: readonly PlanPoint[], index: number): Edge => [requirePresent(points[index], "deck start"), requirePresent(points[index + 1], "deck end")];
  return path.slice(1).map((_, index) => ({ back: edgeOf(behind, index), front: edgeOf(before, index) }));
}

export function clippedSouthOf([a, b]: Edge, limit: number): Edge {
  if (a.z > limit && b.z > limit) return a.z < b.z ? [a, a] : [b, b];
  const cut = (own: PlanPoint, other: PlanPoint): PlanPoint => (own.z <= limit ? own : between(own, other, (own.z - limit) / (own.z - other.z)));
  return [cut(a, b), cut(b, a)];
}
