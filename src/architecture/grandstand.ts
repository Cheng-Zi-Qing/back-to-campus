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
  frontParapet?: number;
  cutSouthAt?: number;
  rows?: number;
  frontGates?: readonly StandGate[];
}>;
export type StandOpening = Readonly<{ along: number; wide: number; depth: readonly [number, number]; floor: number; isOpen?: true }>;
export type StandGate = Readonly<{ along: number; wide: number; top: number }>;
type Span = readonly [number, number];

const ROW_DEEP = 0.8;
const SECTION_WIDE = 9;
const AISLE_WIDE = 1.3;
const BENCH = { from: 0.5, to: 0.86, high: 0.43, thick: 0.07 } as const;
const SEAT_WIDE = 0.5;
const PARAPET = 1;
const WALL_THICK = 0.3;
const LIP = 0.4;
const COPING = { high: 0.18, proud: 0.05 } as const;
const OPENING_WALL = 0.25;
const DOORWAY_HIGH = 2.3;
const LINTEL = 0.15;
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
  const { lineAt, keptAt, rows, stepAt, openings } = rowsOf(block);
  return Array.from({ length: rows }, (_, row) => row).flatMap((row) => {
    const depth = (row + 0.5) / rows;
    const line = lineAt(depth);
    const samples = Math.max(1, Math.round(lengthOf(line) / GROUND_SAMPLE_METERS));
    return Array.from({ length: samples }, (_, index) => (index + 0.5) / samples).filter((along) => along > keptAt(depth)[0] && along < keptAt(depth)[1]).flatMap((along): GroundFault[] => {
      const { x, z } = between(...line, along);
      const opening = openings.find((each) => depth > each.depth[0] && depth < each.depth[1] && Math.abs(each.along - along) * lengthOf(line) < each.wide / 2);
      const above = groundAt(x, z) - (opening?.floor ?? stepAt(row));
      return above > 0 ? [{ x, z, above }] : [];
    });
  });
}

type Row = Readonly<{ level: number; spans: readonly Readonly<{ section: number; span: Span }>[]; near: Edge; far: Edge }>;

const edgeAt = ({ front, back }: Pick<SeatingBlock, "front" | "back">, depth: number): Edge => [between(front[0], back[0], depth), between(front[1], back[1], depth)];

function keptOf([from, to]: Edge, limit = Number.POSITIVE_INFINITY): Span {
  if (from.z <= limit && to.z <= limit) return [0, 1];
  const share = Math.min(1, Math.max(0, (limit - from.z) / (to.z - from.z)));
  if (from.z > limit && to.z > limit) return from.z < to.z ? [0, 0] : [1, 1];
  return from.z <= limit ? [0, share] : [share, 1];
}

const heldWithin = ([left, right]: Span, [low, high]: Span): Span => [Math.min(high, Math.max(low, left)), Math.min(high, Math.max(low, right))];

const rowCount = ({ front, back, rows }: SeatingBlock): number => rows ?? Math.round(lengthOf([between(...front, 0.5), between(...back, 0.5)]) / ROW_DEEP);

export type SteppedSeam = Readonly<{ x: number; z: number; rows: readonly [number, number] }>;
const SAME_SPOT = 0.05;
const SHORTEST_SEAM = 1;

export function steppedSeams(blocks: readonly SeatingBlock[]): SteppedSeam[] {
  const sideOf = ({ front, back }: SeatingBlock, side: 0 | 1): Edge => [front[side], back[side]];
  const isSame = (one: Edge, other: Edge): boolean => one.every((end, index) => lengthOf([end, requirePresent(other[index], "seam end")]) < SAME_SPOT);
  return blocks.flatMap((one, index) => blocks.slice(index + 1).flatMap((other): SteppedSeam[] => {
    const seam = ([0, 1] as const).map((side) => sideOf(one, side)).find((edge) => lengthOf(edge) > SHORTEST_SEAM && ([0, 1] as const).some((side) => isSame(edge, sideOf(other, side))));
    const rows = [rowCount(one), rowCount(other)] as const;
    return seam === undefined || rows[0] === rows[1] ? [] : [{ ...between(...seam, 0.5), rows }];
  }));
}

function rowsOf(block: SeatingBlock) {
  const { front, back, profile, cutSouthAt } = block;
  const lineAt = (depth: number): Edge => edgeAt(block, depth);
  const keptAt = (depth: number): Span => keptOf(lineAt(depth), cutSouthAt);
  const rows = rowCount(block);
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
    const kept = benchRoom([keptAt((row + BENCH.from) / rows), keptAt((row + BENCH.to) / rows)], AISLE_WIDE / 2 / lengthOf(near));
    return { near, far, level: stepAt(row) + BENCH.high, spans: sections.flatMap(({ number, span: whole }) => without([whole], gapsAt(row)).map((span) => ({ section: number, span: heldWithin(span, kept) }))).filter(({ span: [from, to] }) => to > from) };
  };
  return { lineAt, keptAt, rows, stepAt, openings, gapsAt, benchRows: Array.from({ length: rows }, (_, row) => benchRow(row)) };
}

function benchRoom([near, far]: readonly [Span, Span], aisle: number): Span {
  const [low, high] = [Math.max(near[0], far[0]), Math.min(near[1], far[1])];
  return [low > 0 ? low + aisle : low, high < 1 ? high - aisle : high];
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
  const { front, profile, foot, walls, brick = "redBrick", face = brick, parapet = PARAPET, frontParapet = 0, frontGates = [] } = block;
  const { lineAt, keptAt, rows, stepAt, openings, gapsAt, benchRows } = rowsOf(block);
  const strip = (line: Edge, upper: Edge, [low, high]: Span): Quad => [at(line[0], low), at(line[1], low), at(upper[1], high), at(upper[0], high)];
  const steps = Array.from({ length: rows }, (_, row): Quad[] => {
    const [near, far, level] = [lineAt(row / rows), lineAt((row + 1) / rows), stepAt(row)];
    const [nearKept, farKept] = [keptAt(row / rows), keptAt((row + 1) / rows)];
    const treads = without([[0, 1]], gapsAt(row)).map((span) => [heldWithin(span, nearKept), heldWithin(span, farKept)] as const).filter((ends) => ends.some(isWide));
    const risers = row === 0 ? [] : without([nearKept], [...gapsAt(row), ...gapsAt(row - 1)]);
    return [...treads.map(([before, behind]) => strip(cut(near, before), cut(far, behind), [level, level])), ...risers.map((span) => strip(cut(near, span), cut(near, span), [stepAt(row - 1), level]))];
  });
  const benches = benchRows.flatMap(({ near, far, level, spans }) => spans.flatMap(({ span }): Quad[] => [
    strip(cut(near, span), cut(near, span), [level - BENCH.thick, level]), strip(cut(near, span), cut(far, span), [level, level]),
  ]));
  const last = stepAt(rows - 1);
  const lip = strip(cut(lineAt(1), keptAt(1)), cut(lineAt(1), keptAt(1)), [last - LIP, last]);
  kit.add("concrete", quadsGeometry([...steps.flat(), lip]));
  kit.add("lightMetal", quadsGeometry(benches));
  const frontTop = stepAt(0) + frontParapet;
  const behind = lineAt(WALL_THICK / lengthOf([between(...front, 0.5), between(...block.back, 0.5)]));
  const gates = frontGates.map(({ along, wide, top }) => ({ span: [along - wide / 2 / lengthOf(front), along + wide / 2 / lengthOf(front)] as const, top }));
  kit.add(face, quadsGeometry([
    ...without(without([keptAt(0)], gapsAt(0)), gates.map(({ span }) => span)).map((span) => strip(cut(front, span), cut(front, span), [foot.front, frontTop])),
    ...gates.map(({ span, top }) => strip(cut(front, span), cut(front, span), [top, frontTop])),
  ]));
  if (frontParapet !== 0) kit.add(face, quadsGeometry(without([keptAt(0)], gapsAt(0)).flatMap((span) => [
    strip(cut(front, span), cut(behind, span), [frontTop, frontTop]), strip(cut(behind, span), cut(behind, span), [stepAt(0), frontTop]),
  ])));
  for (const opening of openings) addStandOpening(kit, { opening, lineAt, profile });
  walls.forEach((isWalled, side) => {
    if (isWalled) addEndWall(kit, { end: standEnd(block, side), toward: requirePresent(front[1 - side], "other end"), foot: foot.sides, brick, parapet });
  });
}

export const openingOnRows = (block: SeatingBlock, opening: StandOpening): StandOpening => onWholeRows(opening, rowCount(block));

function onWholeRows(opening: StandOpening, rows: number): StandOpening {
  const [from, to] = opening.depth;
  return { ...opening, depth: [Math.floor(from * rows + ROW_SLACK) / rows, Math.ceil(to * rows - ROW_SLACK) / rows] };
}

const isWide = ([from, to]: Span): boolean => to - from > ROW_SLACK;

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

function addStandOpening(kit: Kit, { opening: { along, wide, depth: [from, to], floor, isOpen }, lineAt, profile }: OpeningPlace): void {
  const spot = (depth: number, meters: number): PlanPoint => {
    const line = lineAt(depth);
    return between(...line, along + meters / lengthOf(line));
  };
  const [low, high] = [rakeHeight(profile, from) + PARAPET, rakeHeight(profile, to) + PARAPET];
  const half = wide / 2;
  const doorway = isOpen === true ? Math.min(floor + DOORWAY_HIGH, rakeHeight(profile, to) - LINTEL) : floor + DOORWAY_HIGH;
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
  kit.add("concrete", quadsGeometry([backWall(from, [floor - LIP, Math.max(floor, rakeHeight(profile, from))])]));
  kit.add("precast", quadsGeometry([...sideWalls, ...(high > doorway ? [backWall(to, [doorway, high])] : [])]));
  if (isOpen !== true) kit.add("bronze", quadsGeometry([backWall(to, [floor, Math.min(doorway, high)])]));
}

export type EndPoint = PlanPoint & Readonly<{ y: number }>;

export function standEnd(block: SeatingBlock, side: number): readonly EndPoint[] {
  const { front, back, profile, cutSouthAt = Number.POSITIVE_INFINITY } = block;
  const bends = [0, 1].flatMap((end): number[] => {
    const [from, to] = [requirePresent(front[end], "front end"), requirePresent(back[end], "back end")];
    return from.z > cutSouthAt === to.z > cutSouthAt ? [] : [(cutSouthAt - from.z) / (to.z - from.z)];
  });
  return [...profile.map(({ share }) => share), ...bends].sort((a, b) => a - b).map((depth) => {
    const line = edgeAt(block, depth);
    return { ...between(...line, requirePresent(keptOf(line, cutSouthAt)[side], "kept end")), y: rakeHeight(profile, depth) };
  }).filter(({ z }) => z <= cutSouthAt + ROW_SLACK);
}

type EndWall = Readonly<{ end: readonly EndPoint[]; toward: PlanPoint; foot: number; brick: FacadeMaterial; parapet: number }>;

function addEndWall(kit: Kit, { end, toward, foot, brick, parapet }: EndWall): void {
  const path = end.filter((spot, index) => index === 0 || lengthOf([requirePresent(end[index - 1], "wall point"), spot]) > ROW_SLACK);
  if (path.length < 2) return;
  const inward = isLeftOf(path, toward) ? -1 : 1;
  const [outer, inner, eaves, back] = [0, WALL_THICK, -COPING.proud, WALL_THICK + COPING.proud].map((out) => offsetPath(path, false, inward * out));
  const run = (near: Face, far: Face): Quad[] => path.slice(1).map((upper, index): Quad => {
    const lower = requirePresent(path[index], "wall point");
    return [at(near.spot(index), near.height(lower.y)), at(near.spot(index + 1), near.height(upper.y)), at(far.spot(index + 1), far.height(upper.y)), at(far.spot(index), far.height(lower.y))];
  });
  const faceOf = (line: readonly PlanPoint[] | undefined, height: (y: number) => number): Face => ({ spot: (index) => requirePresent(line?.[index], "wall face"), height });
  const [top, crown] = [(y: number) => y + parapet, (y: number) => y + parapet + COPING.high];
  const ends = (inside: readonly PlanPoint[] | undefined, outside: readonly PlanPoint[] | undefined, [low, high]: readonly [(y: number) => number, (y: number) => number]): Quad[] => [0, path.length - 1].map((index): Quad => {
    const [one, other, { y }] = [requirePresent(inside?.[index], "wall face"), requirePresent(outside?.[index], "wall face"), requirePresent(path[index], "wall end")];
    return [at(one, low(y)), at(other, low(y)), at(other, high(y)), at(one, high(y))];
  });
  kit.add(brick, quadsGeometry([...run(faceOf(outer, () => foot), faceOf(outer, top)), ...run(faceOf(inner, () => foot), faceOf(inner, top)), ...ends(outer, inner, [() => foot, top])]));
  kit.add("precast", quadsGeometry([
    ...run(faceOf(eaves, top), faceOf(eaves, crown)), ...run(faceOf(eaves, crown), faceOf(back, crown)), ...run(faceOf(back, top), faceOf(back, crown)), ...run(faceOf(eaves, top), faceOf(back, top)), ...ends(eaves, back, [top, crown]),
  ]));
}

type Face = Readonly<{ spot: (index: number) => PlanPoint; height: (y: number) => number }>;

function isLeftOf(path: readonly PlanPoint[], { x, z }: PlanPoint): boolean {
  const [from, to] = [requirePresent(path[0], "wall start"), requirePresent(path.at(-1), "wall end")];
  return (z - from.z) * (to.x - from.x) - (x - from.x) * (to.z - from.z) > 0;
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
