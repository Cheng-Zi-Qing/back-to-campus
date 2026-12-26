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
  face?: FacadeMaterial;
  aisles?: (depth: number) => readonly number[];
  openings?: readonly StandOpening[];
  parapet?: number;
}>;
export type StandOpening = Readonly<{ along: number; wide: number; depth: readonly [number, number]; floor: number }>;
type Span = readonly [number, number];

const ROW_DEEP = 0.8;
const SECTION_WIDE = 9;
const AISLE_WIDE = 1.3;
const BENCH = { from: 0.5, to: 0.86, high: 0.43, thick: 0.07 } as const;
const SEAT_WIDE = 0.5;
const PARAPET = 1;
const OPENING_WALL = 0.25;
const DOORWAY_HIGH = 2.3;
const ROW_SLACK = 1e-6;

const between = (a: PlanPoint, b: PlanPoint, share: number): PlanPoint => ({ x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share });
const lengthOf = ([a, b]: Edge): number => Math.hypot(b.x - a.x, b.z - a.z);
const at = ({ x, z }: PlanPoint, y: number): Corner => [x, y, z];

export function rakeHeight(rake: Rake, share: number): number {
  const index = Math.max(1, rake.findIndex((point) => point.share >= share));
  const [low, high] = [requirePresent(rake[index - 1], "lower rake point"), requirePresent(rake[index], "upper rake point")];
  return low.y + ((high.y - low.y) * (share - low.share)) / (high.share - low.share);
}

export type GroundFault = Readonly<{ x: number; z: number; above: number }>;
const GROUND_SAMPLE_METERS = 1;

export function groundThroughStand(block: SeatingBlock, groundAt: (x: number, z: number) => number): GroundFault[] {
  const { lineAt, rows, stepAt, openings } = rowsOf(block);
  return Array.from({ length: rows }, (_, row) => row).flatMap((row) => {
    const depth = (row + 0.5) / rows;
    const line = lineAt(depth);
    const samples = Math.max(1, Math.round(lengthOf(line) / GROUND_SAMPLE_METERS));
    return Array.from({ length: samples }, (_, index) => (index + 0.5) / samples).flatMap((along): GroundFault[] => {
      const { x, z } = between(...line, along);
      const opening = openings.find((each) => depth > each.depth[0] && depth < each.depth[1] && Math.abs(each.along - along) * lengthOf(line) < each.wide / 2);
      const above = groundAt(x, z) - (opening?.floor ?? stepAt(row));
      return above > 0 ? [{ x, z, above }] : [];
    });
  });
}

type Row = Readonly<{ level: number; spans: readonly Readonly<{ section: number; span: Span }>[]; near: Edge; far: Edge }>;

function rowsOf(block: SeatingBlock) {
  const { front, back, profile } = block;
  const lineAt = (depth: number): Edge => [between(front[0], back[0], depth), between(front[1], back[1], depth)];
  const rows = Math.round(lengthOf([between(...front, 0.5), between(...back, 0.5)]) / ROW_DEEP);
  const stepAt = (row: number): number => rakeHeight(profile, (row + 0.5) / rows);
  const openings = (block.openings ?? []).map((opening) => onWholeRows(opening, rows));
  const gapsAt = (row: number): Span[] => openings.filter(({ depth: [from, to] }) => (row + 0.5) / rows > from && (row + 0.5) / rows < to).map(({ along, wide }) => {
    const half = wide / 2 / lengthOf(lineAt(row / rows));
    return [along - half, along + half];
  });
  const sectionCount = Math.max(1, Math.round(Math.max(lengthOf(front), lengthOf(back)) / SECTION_WIDE));
  const evenAisles = Array.from({ length: sectionCount - 1 }, (_, index) => (index + 1) / sectionCount);
  const benchRow = (row: number): Row => {
    const [near, far] = [lineAt((row + BENCH.from) / rows), lineAt((row + BENCH.to) / rows)];
    const sections = sectionsOf(lengthOf(near), block.aisles?.((row + 0.5) / rows) ?? evenAisles);
    return { near, far, level: stepAt(row) + BENCH.high, spans: sections.flatMap(({ number, span: whole }) => without([whole], gapsAt(row)).map((span) => ({ section: number, span }))) };
  };
  return { lineAt, rows, stepAt, openings, gapsAt, benchRows: Array.from({ length: rows }, (_, row) => benchRow(row)) };
}

const cut = (line: Edge, [left, right]: Span): Edge => [between(...line, left), between(...line, right)];

export type Seat = Readonly<{ x: number; y: number; z: number; heading: number; section: number }>;

export function seatsIn(block: SeatingBlock): Seat[] {
  return rowsOf(block).benchRows.flatMap(({ level, spans, near, far }) => spans.flatMap(({ section, span }) => {
    const [bench, behind] = [cut(near, span), cut(far, span)];
    const count = Math.floor(lengthOf(bench) / SEAT_WIDE);
    return Array.from({ length: count }, (_, index): Seat => {
      const share = (index + 0.5) / count;
      const [seat, back] = [between(...bench, share), between(...behind, share)];
      return { ...seat, y: level, heading: Math.atan2(back.x - seat.x, back.z - seat.z), section };
    });
  }));
}

export function addSeating(kit: Kit, block: SeatingBlock): void {
  const { front, back, profile, foot, walls, brick = "redBrick", face = brick, parapet = PARAPET } = block;
  const { lineAt, rows, stepAt, openings, gapsAt, benchRows } = rowsOf(block);
  const strip = (line: Edge, upper: Edge, [low, high]: Span): Quad => [at(line[0], low), at(line[1], low), at(upper[1], high), at(upper[0], high)];
  const steps = Array.from({ length: rows }, (_, row): Quad[] => {
    const [near, far, level] = [lineAt(row / rows), lineAt((row + 1) / rows), stepAt(row)];
    return without([[0, 1]], gapsAt(row)).flatMap((span) => [
      strip(cut(near, span), cut(far, span), [level, level]),
    ]).concat(row === 0 ? [] : without([[0, 1]], [...gapsAt(row), ...gapsAt(row - 1)]).map((span) => strip(cut(near, span), cut(near, span), [stepAt(row - 1), level])));
  });
  const benches = benchRows.flatMap(({ near, far, level, spans }) => spans.flatMap(({ span }): Quad[] => [
    strip(cut(near, span), cut(near, span), [level - BENCH.thick, level]), strip(cut(near, span), cut(far, span), [level, level]),
  ]));
  kit.add("concrete", quadsGeometry(steps.flat()));
  kit.add("lightMetal", quadsGeometry(benches));
  kit.add(face, quadsGeometry(without([[0, 1]], gapsAt(0)).map((span) => strip(cut(front, span), cut(front, span), [foot.front, stepAt(0)]))));
  for (const opening of openings) addStandOpening(kit, { opening, lineAt, profile });
  walls.forEach((isWalled, side) => {
    if (isWalled) addEndWall(kit, { from: requirePresent(front[side], "front end"), to: requirePresent(back[side], "back end"), foot: foot.sides, profile, brick, parapet });
  });
}

function onWholeRows(opening: StandOpening, rows: number): StandOpening {
  const [from, to] = opening.depth;
  return { ...opening, depth: [Math.floor(from * rows + ROW_SLACK) / rows, Math.ceil(to * rows - ROW_SLACK) / rows] };
}

function without(spans: readonly Span[], gaps: readonly Span[]): Span[] {
  return gaps.reduce<Span[]>((left, [from, to]) => left.flatMap(([start, end]): Span[] => [[start, Math.min(end, from)], [Math.max(start, to), end]]).filter(([start, end]) => end > start), [...spans]);
}

type Section = Readonly<{ number: number; span: Span }>;

function sectionsOf(width: number, aisles: readonly number[]): Section[] {
  const half = AISLE_WIDE / 2 / width;
  const middles = [0, ...[...aisles].sort((a, b) => a - b), 1];
  return middles.slice(1).flatMap((to, index): Section[] => {
    const span: Span = [Math.max(0, requirePresent(middles[index], "aisle before the section")) + half, Math.min(1, to) - half];
    return span[1] > span[0] ? [{ number: index, span }] : [];
  });
}

export function aislesThrough({ front, back }: Pick<SeatingBlock, "front" | "back">, spots: readonly PlanPoint[]): (depth: number) => readonly number[] {
  return (depth) => {
    const [from, to] = [between(front[0], back[0], depth), between(front[1], back[1], depth)];
    return spots.map(({ x, z }) => ((x - from.x) * (to.x - from.x) + (z - from.z) * (to.z - from.z)) / lengthOf([from, to]) ** 2);
  };
}

type OpeningPlace = Readonly<{ opening: StandOpening; lineAt: (depth: number) => Edge; profile: Rake }>;

function addStandOpening(kit: Kit, { opening: { along, wide, depth: [from, to], floor }, lineAt, profile }: OpeningPlace): void {
  const spot = (depth: number, meters: number): PlanPoint => {
    const line = lineAt(depth);
    return between(...line, along + meters / lengthOf(line));
  };
  const [low, high] = [rakeHeight(profile, from) + PARAPET, rakeHeight(profile, to) + PARAPET];
  const half = wide / 2;
  const doorway = floor + DOORWAY_HIGH;
  kit.add("concrete", quadsGeometry([[at(spot(from, -half), floor), at(spot(from, half), floor), at(spot(to, half), floor), at(spot(to, -half), floor)]]));
  const sideWalls = [-1, 1].flatMap((side): Quad[] => {
    const [inner, outer] = [side * (half - OPENING_WALL), side * half];
    const upright = (away: number): Quad => [at(spot(from, away), floor), at(spot(to, away), floor), at(spot(to, away), high), at(spot(from, away), low)];
    return [
      upright(inner), upright(outer),
      [at(spot(from, inner), low), at(spot(from, outer), low), at(spot(to, outer), high), at(spot(to, inner), high)],
      [at(spot(from, inner), floor), at(spot(from, outer), floor), at(spot(from, outer), low), at(spot(from, inner), low)],
    ];
  });
  const backWall = (depth: number, [bottom, top]: Span): Quad => [at(spot(depth, -half), bottom), at(spot(depth, half), bottom), at(spot(depth, half), top), at(spot(depth, -half), top)];
  kit.add("precast", quadsGeometry([...sideWalls, ...(high > doorway ? [backWall(to, [doorway, high])] : [])]));
  kit.add("bronze", quadsGeometry([backWall(to, [floor, Math.min(doorway, high)])]));
}

type EndWall = Readonly<{ from: PlanPoint; to: PlanPoint; foot: number; profile: Rake; brick: FacadeMaterial; parapet: number }>;

function addEndWall(kit: Kit, { from, to, foot, profile, brick, parapet }: EndWall): void {
  const spans = profile.slice(1).map((upper, index) => [requirePresent(profile[index], "lower rake point"), upper] as const);
  const quads = (lift: number, base: (y: number) => number): Quad[] =>
    spans.map(([low, high]) => {
      const [a, b] = [between(from, to, low.share), between(from, to, high.share)];
      return [at(a, base(low.y)), at(b, base(high.y)), at(b, high.y + lift), at(a, low.y + lift)];
    });
  kit.add(brick, quadsGeometry(quads(parapet, () => foot)));
  kit.add("precast", quadsGeometry(quads(parapet + 0.25, (y) => y + parapet)));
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
