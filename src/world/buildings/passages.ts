import type { PlanPoint } from "../../architecture/parts";
import { requirePresent } from "../../invariant";
import type { Building } from "../mapPackage";
import { isInsideRing } from "../rings";
import type { Ring } from "../rings";
import type { Mass, WallSide } from "./massing";
import { shaded, tintOf, wallFrame } from "./meshWriter";
import type { Tint, Writers } from "./meshWriter";
import type { Recipe } from "./recipe";
import { undersideTriangles } from "./underside";
import type { WallRow } from "./wallPlan";

export type Hole = Readonly<{ left: number; right: number; top: number }>;
export type ColumnShape = "round" | "square";
export type Passage = Readonly<{ ring: Ring; top: number; columns: Ring; columnShape: ColumnShape }>;
type Rect = Readonly<{ left: number; right: number; bottom: number; top: number }>;
type Edge = Readonly<{ from: PlanPoint; to: PlanPoint }>;
export type OpenWall = Readonly<{ ring: Ring; open?: readonly Ring[] }>;
type GroundHeight = (x: number, z: number) => number;

const STEP = 0.1;
const BESIDE = 0.3;
const NARROWEST = 0.5;
const BELOW_GROUND = 1;
const COLUMN_RADIUS = 0.35;
const COLUMN_BODY = 0.5;
const COLUMN_SIDES = { round: 12, square: 4 } as const;
const LINING_SHADE = 0.9;
const COLUMN_TINT: Tint = shaded(tintOf("#b3ab9d"), 0.95);

const highestUnder = (ring: Ring, groundAt: GroundHeight): number => Math.max(...ring.map(([x, z]) => groundAt(x, z)));

export const planPassages = ({ passages = [] }: Pick<Building, "passages">, groundAt: GroundHeight): Passage[] =>
  passages.map(({ ring, clearance, columns = [], columnShape = "round" }) => ({ ring, columns, columnShape, top: highestUnder(ring, groundAt) + clearance }));

function stretchesAlong({ from, to }: Edge, isWanted: (x: number, z: number) => boolean): Readonly<{ left: number; right: number }>[] {
  const { at, length } = wallFrame(from, to);
  const count = Math.max(1, Math.round(length / STEP));
  const size = length / count;
  const wanted = Array.from({ length: count }, (_, index) => { const [x, , z] = at((index + 0.5) * size, 0, 0); return isWanted(x, z); });
  const starts = wanted.flatMap((isIn, index) => (isIn && wanted[index - 1] !== true ? [index] : []));
  return starts.map((start) => {
    const end = wanted.indexOf(false, start);
    return { left: start * size, right: (end < 0 ? count : end) * size };
  }).filter(({ left, right }) => right - left > NARROWEST);
}

export function holesIn(wall: Edge, passages: readonly Passage[]): Hole[] {
  const { at } = wallFrame(wall.from, wall.to);
  const [originX, , originZ] = at(0, 0, 0);
  const [inX, , inZ] = at(0, 0, -BESIDE);
  return passages.flatMap(({ ring, top }) => stretchesAlong(wall, (x, z) => isInsideRing(ring, x + inX - originX, z + inZ - originZ)).map((stretch) => ({ ...stretch, top })));
}

export const outsideHoles = (rect: Rect, holes: readonly Hole[]): Rect[] => holes.reduce<Rect[]>((parts, hole) => parts.flatMap((part) => withoutHole(part, hole)), [rect]);

function withoutHole(rect: Rect, { left, right, top }: Hole): Rect[] {
  if (rect.bottom >= top || rect.right <= left || rect.left >= right) return [rect];
  const [from, to] = [Math.max(rect.left, left), Math.min(rect.right, right)];
  return [
    { ...rect, right: from },
    { ...rect, left: to },
    { left: from, right: to, bottom: Math.max(rect.bottom, top), top: rect.top },
  ].filter((part) => part.right > part.left && part.top > part.bottom);
}

const clearOf = (rows: readonly WallRow[], holes: readonly Hole[]): WallRow[] => rows.map((row) => ({
  ...row,
  openings: row.openings.filter(({ left, right, foot }) => !holes.some((hole) => (foot?.bottom ?? row.bottom) < hole.top && right > hole.left && left < hole.right)),
}));

export function withPassages(masses: readonly Mass[], passages: readonly Passage[]): readonly Mass[] {
  if (passages.length === 0) return masses;
  const opened = masses.map((mass, index) => (index > 0 ? mass : { ...mass, passages, sides: mass.sides.map((side) => withHoles(side, holesIn(side, passages))) }));
  return hasEntrance(masses) && !hasEntrance(opened) ? withNextDoorAsEntrance(opened) : opened;
}

const hasEntrance = (masses: readonly Mass[]): boolean => masses.some(({ sides }) => sides.some(({ entrance }) => entrance !== null));

function withNextDoorAsEntrance(masses: readonly Mass[]): readonly Mass[] {
  const next = masses.flatMap(({ sides }) => sides).find(({ sideDoors }) => sideDoors.length > 0);
  if (next === undefined) return masses;
  const [entrance = null, ...sideDoors] = next.sideDoors;
  return masses.map((mass) => ({ ...mass, sides: mass.sides.map((side) => (side === next ? { ...side, entrance, sideDoors, isFront: true } : side)) }));
}

function withHoles(side: WallSide, holes: readonly Hole[]): WallSide {
  if (holes.length === 0) return side;
  const isClear = ({ along }: Readonly<{ along: number }>): boolean => !holes.some(({ left, right }) => along > left && along < right);
  return { ...side, holes, rows: clearOf(side.rows, holes), entrance: side.entrance !== null && isClear(side.entrance) ? side.entrance : null, sideDoors: side.sideDoors.filter(isClear) };
}

export function writePassage(writers: Writers, { ring, top, columns, columnShape }: Passage, { recipe, building, foot }: Mass): void {
  const tint = shaded(tintOf(recipe.tint), LINING_SHADE);
  ring.forEach(([x, z], index) => {
    const [nextX, nextZ] = requirePresent(ring[(index + 1) % ring.length], "next corner of a passage");
    writeLining(writers, { edge: facingIn({ from: { x, z }, to: { x: nextX, z: nextZ } }, ring), top, foot, ring: building.ring }, { surface: recipe.wall, tint });
  });
  for (const corners of undersideTriangles(ring.map(([x, z]) => ({ x, z })), top)) writers.paint.quad(corners, COLUMN_TINT);
  for (const spot of columns) writeColumn(writers, cornersOf(spot, { radius: COLUMN_RADIUS, shape: columnShape, turned: directionOf(ring) }), { bottom: foot, top });
}

function facingIn(edge: Edge, ring: Ring): Edge {
  const { at, length } = wallFrame(edge.from, edge.to);
  const [x, , z] = at(length / 2, 0, BESIDE);
  return isInsideRing(ring, x, z) ? edge : { from: edge.to, to: edge.from };
}

type Lining = Readonly<{ edge: Edge; top: number; foot: number; ring: Ring }>;

function writeLining(writers: Writers, { edge, top, foot, ring }: Lining, { surface, tint }: Readonly<{ surface: Recipe["wall"]; tint: Tint }>): void {
  const { at } = wallFrame(edge.from, edge.to);
  const [originX, , originZ] = at(0, 0, 0);
  const [behindX, , behindZ] = at(0, 0, -BESIDE);
  for (const { left, right } of stretchesAlong(edge, (x, z) => isInsideRing(ring, x + behindX - originX, z + behindZ - originZ))) {
    writers[surface].quad([at(left, foot, 0), at(right, foot, 0), at(right, top, 0), at(left, top, 0)], tint, [left, foot, right, top]);
  }
}

function directionOf([first, second]: Ring): number {
  const [[fromX, fromZ], [toX, toZ]] = [requirePresent(first, "first corner of a passage"), requirePresent(second, "second corner of a passage")];
  return Math.atan2(toZ - fromZ, toX - fromX);
}

function cornersOf([x, z]: readonly [number, number], { radius, shape, turned }: Readonly<{ radius: number; shape: ColumnShape; turned: number }>): [number, number][] {
  const sides = COLUMN_SIDES[shape];
  const reach = shape === "square" ? radius * Math.SQRT2 : radius;
  return Array.from({ length: sides }, (_, side) => { const turn = turned + ((side + 0.5) * 2 * Math.PI) / sides; return [x + Math.cos(turn) * reach, z + Math.sin(turn) * reach]; });
}

function writeColumn(writers: Writers, around: Ring, { bottom, top }: Readonly<{ bottom: number; top: number }>): void {
  around.forEach(([x, z], side) => {
    const [nextX, nextZ] = requirePresent(around[(side + 1) % around.length], "next side of a column");
    writers.concrete.quad([[nextX, bottom - BELOW_GROUND, nextZ], [x, bottom - BELOW_GROUND, z], [x, top, z], [nextX, top, nextZ]], COLUMN_TINT);
  });
}

export const openGround = ({ ring, passages = [] }: Pick<Building, "ring" | "passages">): OpenWall[] => [
  { ring, ...(passages.length === 0 ? {} : { open: passages.map((passage) => passage.ring) }) },
  ...passages.flatMap(({ ring: way, columns = [], columnShape = "round" }) => columns.map((spot) => ({ ring: cornersOf(spot, { radius: COLUMN_BODY, shape: columnShape, turned: directionOf(way) }) }))),
];

export type Side = readonly [from: Ring[number], to: Ring[number]];
const sidesOf = (ring: Ring): Side[] => ring.map((from, index) => [from, ring[(index + 1) % ring.length] ?? from]);

export const isWalledIn = ({ ring, open = [] }: OpenWall, x: number, z: number): boolean => isInsideRing(ring, x, z) && !open.some((way) => isInsideRing(way, x, z));

export function standingSides({ ring, open = [] }: OpenWall): Side[] {
  if (open.length === 0) return sidesOf(ring);
  const wall = { ring, open };
  const outer = sidesOf(ring).flatMap((side) => partsWhere(side, (beside) => beside.some(([x, z]) => isWalledIn(wall, x, z))));
  const linings = open.flatMap((way) => sidesOf(way)).flatMap((side) => partsWhere(side, (beside) => beside.some(([x, z]) => isWalledIn(wall, x, z)) && beside.some(([x, z]) => open.some((way) => isInsideRing(way, x, z)))));
  return [...outer, ...linings];
}

function partsWhere([[fromX, fromZ], [toX, toZ]]: Side, isWanted: (beside: Ring) => boolean): Side[] {
  const edge = { from: { x: fromX, z: fromZ }, to: { x: toX, z: toZ } };
  const { at, length } = wallFrame(edge.from, edge.to);
  if (length === 0) return [];
  const [startX, , startZ] = at(0, 0, 0);
  const [outX, , outZ] = at(0, 0, BESIDE);
  const [asideX, asideZ] = [outX - startX, outZ - startZ];
  const spotAt = (along: number): Ring[number] => { const [x, , z] = at(along, 0, 0); return [x, z]; };
  return stretchesAlong(edge, (x, z) => isWanted([[x + asideX, z + asideZ], [x - asideX, z - asideZ]])).map(({ left, right }): Side => [spotAt(left), spotAt(right)]);
}
