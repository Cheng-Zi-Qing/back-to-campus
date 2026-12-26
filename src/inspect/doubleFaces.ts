import { Triangle, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { isSettled, LAYER_STEP, leadToStayInFront, pushedBackOf } from "../architecture/materialLayers";

export type PaintedPart = Readonly<{ material: string; geometry: BufferGeometry }>;
export type DoubleFace = Readonly<{ materials: readonly [string, string]; area: number; x: number; y: number; z: number }>;
type Speck = Readonly<{ material: string; depth: number; tilt: number; normal: Vector3; at: Vector3 }>;
type Fight = readonly [Speck, Speck];
type FightFinder = (specks: readonly Speck[], groundAt: GroundHeight) => readonly Fight[];
type GroundHeight = (x: number, z: number) => number;
type Indoors = (x: number, z: number) => boolean;
type Axis = "x" | "y" | "z";

const CELL = 0.25;
const OFF_THE_ROUND_SIZES = 0.3717;
const TOO_CLOSE = 0.012;
const STILL_TOGETHER = 0.0004;
const SAME_WAY = 0.995;
const COVERED_WITHIN = 0.6;
const UNDER_GROUND = 0.05;
const SMALLEST = 0.3;
const SEE_THROUGH = /glass/i;
const ACROSS: Readonly<Record<Axis, readonly [Axis, Axis]>> = { x: ["y", "z"], y: ["x", "z"], z: ["x", "y"] };

type Cells = ReadonlyMap<string, readonly Speck[]>;
type Surroundings = Readonly<{ groundAt: GroundHeight; isIndoors: Indoors }>;

export const doubleFaces = (parts: readonly PaintedPart[], groundAt: GroundHeight, isIndoors: Indoors = () => false): DoubleFace[] => placesWhere(fightsIn, cellsOf(parts), { groundAt, isIndoors });
export const buriedFaces = (parts: readonly PaintedPart[], groundAt: GroundHeight): DoubleFace[] => placesWhere(buriedIn, cellsOf(parts), { groundAt, isIndoors: () => false });

export function faultyFaces(parts: readonly PaintedPart[], groundAt: GroundHeight, isIndoors: Indoors): Readonly<{ double: DoubleFace[]; buried: DoubleFace[] }> {
  const cells = cellsOf(parts);
  return { double: placesWhere(fightsIn, cells, { groundAt, isIndoors }), buried: placesWhere(buriedIn, cells, { groundAt, isIndoors: () => false }) };
}

function cellsOf(parts: readonly PaintedPart[]): Cells {
  const cells = new Map<string, Speck[]>();
  for (const { material, geometry } of parts) for (const triangle of trianglesOf(geometry)) for (const [key, speck] of specksOn(triangle, material)) {
    const known = cells.get(key);
    if (known === undefined) cells.set(key, [speck]);
    else known.push(speck);
  }
  return cells;
}

function placesWhere(find: FightFinder, cells: Cells, { groundAt, isIndoors }: Surroundings): DoubleFace[] {
  const fights = new Map<string, Map<string, Vector3>>();
  const isCeiling = ({ normal, at }: Speck): boolean => normal.y < -SAME_WAY && isIndoors(at.x, at.z);
  for (const [key, specks] of cells) for (const [one, other] of find(specks, groundAt)) {
    if (isCeiling(one)) continue;
    const pair = [one.material, other.material, key.slice(0, 2), Math.round(one.depth)].join(" ");
    fights.set(pair, (fights.get(pair) ?? new Map<string, Vector3>()).set(key.slice(2), one.at));
  }
  return [...fights].flatMap(([pair, cellsOfPair]) => {
    const spots = broadSpots(cellsOfPair);
    if (spots.length === 0) return [];
    const [first = "", second = ""] = pair.split(" ");
    const middle = spots.reduce((sum, spot) => sum.add(spot), new Vector3()).divideScalar(spots.length);
    const nearest = spots.reduce((best, spot) => (spot.distanceTo(middle) < best.distanceTo(middle) ? spot : best));
    const area = spots.length * CELL ** 2;
    return area < SMALLEST ? [] : [{ materials: [first, second] as const, area, x: nearest.x, y: nearest.y, z: nearest.z }];
  }).toSorted((a, b) => b.area - a.area);
}

function broadSpots(spots: ReadonlyMap<string, Vector3>): Vector3[] {
  return [...spots].flatMap(([cell, spot]) => {
    const [column = 0, row = 0] = cell.split(",").map(Number);
    const isWide = spots.has(`${column - 1},${row}`) || spots.has(`${column + 1},${row}`);
    const isHigh = spots.has(`${column},${row - 1}`) || spots.has(`${column},${row + 1}`);
    return isWide && isHigh ? [spot] : [];
  });
}

function* trianglesOf(geometry: BufferGeometry): Generator<Triangle> {
  const [position, index] = [geometry.getAttribute("position"), geometry.getIndex()];
  const count = index?.count ?? position.count;
  for (let corner = 0; corner + 2 < count; corner += 3) {
    const [a, b, c] = [0, 1, 2].map((step) => new Vector3().fromBufferAttribute(position, index?.getX(corner + step) ?? corner + step));
    if (a !== undefined && b !== undefined && c !== undefined) yield new Triangle(a, b, c);
  }
}

const spotOf = (cell: number): number => (cell + OFF_THE_ROUND_SIZES) * CELL;
const firstCell = (from: number): number => Math.ceil(from / CELL - OFF_THE_ROUND_SIZES);

function* specksOn(triangle: Triangle, material: string): Generator<readonly [string, Speck]> {
  const normal = triangle.getNormal(new Vector3());
  if (normal.lengthSq() === 0) return;
  const axis = (["x", "y", "z"] as const).reduce((most, each) => (Math.abs(normal[each]) > Math.abs(normal[most]) ? each : most));
  const [u, v] = ACROSS[axis];
  const corners = [triangle.a, triangle.b, triangle.c];
  const [fromU, toU, fromV, toV] = [Math.min(...corners.map((at) => at[u])), Math.max(...corners.map((at) => at[u])), Math.min(...corners.map((at) => at[v])), Math.max(...corners.map((at) => at[v]))];
  for (let column = firstCell(fromU); spotOf(column) <= toU; column++) for (let row = firstCell(fromV); spotOf(row) <= toV; row++) {
    const at = new Vector3();
    at[u] = spotOf(column);
    at[v] = spotOf(row);
    at[axis] = triangle.a[axis] - (normal[u] * (at[u] - triangle.a[u]) + normal[v] * (at[v] - triangle.a[v])) / normal[axis];
    if (triangle.containsPoint(at)) yield [`${axis}${normal[axis] > 0 ? "+" : "-"}${column},${row}`, { material, depth: at[axis] * Math.sign(normal[axis]), tilt: Math.abs(normal[axis]), normal, at }];
  }
}

const isUnderGround = ({ at }: Speck, groundAt: GroundHeight): boolean => at.y < groundAt(at.x, at.z) - UNDER_GROUND;

function buriedIn(specks: readonly Speck[], groundAt: GroundHeight): Fight[] {
  const [front, ...others] = specks.toSorted((one, other) => other.depth - one.depth);
  if (front === undefined || isUnderGround(front, groundAt)) return [];
  const swallows = (back: Speck): boolean => {
    const lead = (front.depth - back.depth) * front.tilt;
    return back.material !== front.material && lead >= TOO_CLOSE && lead < COVERED_WITHIN && front.normal.dot(back.normal) > SAME_WAY && lead < leadToStayInFront(front.material, back.material);
  };
  return others.filter(swallows).slice(0, 1).map((back) => [front, back] as const);
}

function fightsIn(specks: readonly Speck[], groundAt: GroundHeight): Fight[] {
  if (specks.length < 2) return [];
  const isHidden = (speck: Speck): boolean => isUnderGround(speck, groundAt) || specks.some((other) => !SEE_THROUGH.test(other.material) && other.depth > speck.depth + TOO_CLOSE && other.depth < speck.depth + COVERED_WITHIN);
  const leadOf = (one: Speck, other: Speck): number => (one.depth - other.depth) * one.tilt;
  const meetsWhenMoved = (one: Speck, other: Speck): boolean => Math.abs(leadOf(one, other) - (pushedBackOf(one.material) - pushedBackOf(other.material)) * LAYER_STEP) < STILL_TOGETHER;
  const isUnsettled = (one: Speck, other: Speck): boolean => !isSettled(one.material, other.material) && Math.abs(leadOf(one, other)) < TOO_CLOSE;
  const isFight = (one: Speck, other: Speck): boolean => one.material !== other.material && (isUnsettled(one, other) || meetsWhenMoved(one, other)) && one.normal.dot(other.normal) > SAME_WAY;
  return specks.flatMap((one, index) => specks.slice(index + 1).filter((other) => isFight(one, other)).map((other) => [one, other] as const)).filter(([one, other]) => !isHidden(one) && !isHidden(other)).slice(0, 1).map(([one, other]) => (one.material < other.material ? [one, other] : [other, one]));
}
