import { Ray, Triangle, Vector3 } from "three";
import { requirePresent } from "../invariant";
import type { PaintedPart } from "./doubleFaces";

export type PaperEdge = Readonly<{ material: string; open: number; x: number; y: number; z: number; view: readonly [number, number, number] }>;
type GroundHeight = (x: number, z: number) => number;
type Close = Readonly<{ spots: readonly (readonly [x: number, z: number])[]; reach: number }>;
type Near = (at: Vector3) => readonly Face[];
type Surroundings = Readonly<{ near: Near; groundAt: GroundHeight }>;
type Face = Readonly<{ material: string; triangle: Triangle; corners: readonly [string, string, string]; isFlat: boolean }>;
type Side = Readonly<{ from: Vector3; to: Vector3 }>;
type Sheet = Readonly<{ faces: ReadonlySet<Face>; sides: readonly Side[] }>;

const TRULY_ONE_SHEET = /glass|^awning$/i;
const FLAT_ENOUGH = 0.7;
const WELD = 100;
const CELL = 1.5;
const STEP = 0.4;
const TOUCHING = 0.12;
const ON_THE_GROUND = 0.3;
const SHORTEST = 1.5;
const NARROWEST = 0.7;
const TINY = 1e-6;
const CLEAR = /^clearGlass$/;
const VIEW_FAR = 90;
const LOOK_FROM = 0.02;
const FEWEST_VIEWS = 2;
const EYE_SLOPE = 0.3;
const VIEWS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x + 0.13 * z, y + 0.07 * x, z + 0.11 * y)))).filter((view) => view.length() > 0.5).map((view) => view.normalize());

export function paperEdges(parts: readonly PaintedPart[], groundAt: GroundHeight, { nextDoor = [], close }: Readonly<{ nextDoor?: readonly PaintedPart[]; close?: Close }> = {}): PaperEdge[] {
  const faces = parts.flatMap(facesOf);
  const around = { near: neighbourhood(faces), groundAt };
  const touching = nextDoor.length === 0 ? around.near : neighbourhood([...faces, ...nextDoor.flatMap(facesOf)]);
  const flat = faces.filter(({ isFlat, material }) => isFlat && !TRULY_ONE_SHEET.test(material));
  return sheetsOf(flat).filter((sheet) => close === undefined || isClose(sheet, close)).filter((sheet) => widthOf(sheet) > NARROWEST).flatMap(({ faces: own, sides }): PaperEdge[] => {
    const open = sides.flatMap(samplesOn).filter(({ at }) => at.y - groundAt(at.x, at.z) > ON_THE_GROUND && !touching(at).some((face) => !own.has(face) && touches(face, at))).filter(({ at }) => viewsFrom(at, around).length >= FEWEST_VIEWS);
    const length = open.reduce((sum, sample) => sum + sample.length, 0);
    if (length < SHORTEST) return [];
    const middle = open.reduce((sum, { at }) => sum.add(at), new Vector3()).divideScalar(open.length);
    const { at } = open.reduce((best, sample) => (sample.at.distanceTo(middle) < best.at.distanceTo(middle) ? sample : best));
    const view = viewsFrom(at, around).toSorted((a, b) => Math.abs(a.y - EYE_SLOPE) - Math.abs(b.y - EYE_SLOPE))[0];
    return [{ view: requirePresent(view, "open view").toArray(), material: requirePresent([...own][0], "face of the sheet").material, open: length, x: at.x, y: at.y, z: at.z }];
  }).toSorted((a, b) => b.open - a.open);
}

function isClose({ sides }: Sheet, { spots, reach }: Close): boolean {
  const corners = sides.flatMap(({ from, to }) => [from, to]);
  const [xs, zs] = [corners.map(({ x }) => x), corners.map(({ z }) => z)];
  const [west, east, north, south] = [xs.reduce((a, b) => Math.min(a, b), Infinity), xs.reduce((a, b) => Math.max(a, b), -Infinity), zs.reduce((a, b) => Math.min(a, b), Infinity), zs.reduce((a, b) => Math.max(a, b), -Infinity)];
  return spots.some(([x, z]) => x > west - reach && x < east + reach && z > north - reach && z < south + reach);
}

function widthOf({ faces, sides }: Sheet): number {
  const area = [...faces].reduce((sum, { triangle }) => sum + triangle.getArea(), 0);
  return (2 * area) / sides.reduce((sum, { from, to }) => sum + from.distanceTo(to), 0);
}

function facesOf({ material, geometry }: PaintedPart): Face[] {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = (index?.count ?? position.count) / 3;
  const cornerAt = (order: number): Vector3 => new Vector3().fromBufferAttribute(position, index?.getX(order) ?? order);
  return Array.from({ length: count }, (_, number) => new Triangle(cornerAt(number * 3), cornerAt(number * 3 + 1), cornerAt(number * 3 + 2)))
    .filter((triangle) => triangle.getArea() > TINY)
    .map((triangle) => ({ material, triangle, corners: [nameOf(triangle.a), nameOf(triangle.b), nameOf(triangle.c)], isFlat: Math.abs(triangle.getNormal(new Vector3()).y) > FLAT_ENOUGH }));
}

const nameOf = ({ x, y, z }: Vector3): string => `${Math.round(x * WELD)},${Math.round(y * WELD)},${Math.round(z * WELD)}`;

function sidesOf({ triangle: { a, b, c }, corners: [first, second, third] }: Face): readonly Readonly<{ name: string; side: Side }>[] {
  const named = (from: Vector3, to: Vector3, ends: readonly [string, string]) => ({ name: [...ends].sort().join(" "), side: { from, to } });
  return [named(a, b, [first, second]), named(b, c, [second, third]), named(c, a, [third, first])];
}

function sheetsOf(faces: readonly Face[]): Sheet[] {
  const sharing = new Map<string, Face[]>();
  for (const face of faces) for (const { name } of sidesOf(face)) {
    const key = `${face.material} ${name}`;
    sharing.set(key, [...(sharing.get(key) ?? []), face]);
  }
  const seen = new Set<Face>();
  return faces.flatMap((start): Sheet[] => {
    if (seen.has(start)) return [];
    seen.add(start);
    const own = [start];
    for (const face of own) for (const { name } of sidesOf(face)) for (const next of sharing.get(`${face.material} ${name}`) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      own.push(next);
    }
    const sides = own.flatMap((face) => sidesOf(face).filter(({ name }) => sharing.get(`${face.material} ${name}`)?.length === 1).map(({ side }) => side));
    return [{ faces: new Set(own), sides }];
  });
}

function samplesOn({ from, to }: Side): Readonly<{ at: Vector3; length: number }>[] {
  const length = from.distanceTo(to);
  const count = Math.max(1, Math.round(length / STEP));
  return Array.from({ length: count }, (_, index) => ({ at: from.clone().lerp(to, (index + 0.5) / count), length: length / count }));
}

function touches({ triangle }: Face, at: Vector3): boolean {
  return triangle.closestPointToPoint(at, new Vector3()).distanceTo(at) < TOUCHING;
}

function viewsFrom(at: Vector3, around: Surroundings): readonly Vector3[] {
  return VIEWS.filter((view) => isOpenView(new Ray(at.clone().addScaledVector(view, LOOK_FROM), view), around));
}

function isOpenView(ray: Ray, { near, groundAt }: Surroundings): boolean {
  const seen = new Set<Face>();
  for (const spot of cellsAlong(ray)) {
    if (spot.y < groundAt(spot.x, spot.z)) return false;
    for (const face of near(spot)) {
      if (seen.has(face)) continue;
      seen.add(face);
      const { a, b, c } = face.triangle;
      const hit = CLEAR.test(face.material) ? null : ray.intersectTriangle(a, b, c, false, new Vector3());
      if (hit !== null && hit.distanceTo(ray.origin) < VIEW_FAR) return false;
    }
  }
  return true;
}

function cellsAlong({ origin, direction }: Ray): readonly Vector3[] {
  const crossings = (["x", "y", "z"] as const).flatMap((axis): number[] => {
    const [from, along] = [origin[axis], direction[axis]];
    if (Math.abs(along) < TINY) return [];
    const first = along > 0 ? Math.floor(from / CELL) + 1 : Math.ceil(from / CELL) - 1;
    return Array.from({ length: Math.ceil((VIEW_FAR * Math.abs(along)) / CELL) + 1 }, (_, index) => ((first + index * Math.sign(along)) * CELL - from) / along);
  }).filter((far) => far > 0 && far < VIEW_FAR);
  const stops = [0, ...crossings.sort((a, b) => a - b), VIEW_FAR];
  return stops.slice(1).map((far, index) => origin.clone().addScaledVector(direction, (far + (stops[index] ?? 0)) / 2));
}

function neighbourhood(faces: readonly Face[]): Near {
  const cells = new Map<string, Face[]>();
  const cellOf = (value: number): number => Math.floor(value / CELL);
  for (const face of faces) {
    const { a, b, c } = face.triangle;
    const [low, high] = [a.clone().min(b).min(c).subScalar(TOUCHING), a.clone().max(b).max(c).addScalar(TOUCHING)];
    for (let x = cellOf(low.x); x <= cellOf(high.x); x++) for (let y = cellOf(low.y); y <= cellOf(high.y); y++) for (let z = cellOf(low.z); z <= cellOf(high.z); z++) {
      const key = `${x},${y},${z}`;
      const known = cells.get(key);
      if (known === undefined) cells.set(key, [face]);
      else known.push(face);
    }
  }
  return ({ x, y, z }) => cells.get(`${cellOf(x)},${cellOf(y)},${cellOf(z)}`) ?? [];
}
