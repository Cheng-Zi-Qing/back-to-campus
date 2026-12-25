import { BoxGeometry, CircleGeometry, CylinderGeometry, Matrix4, ShapeUtils, Vector2 } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";
import { isInsideRing } from "../world/rings";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, placedIn, quadsGeometry, sweepGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type Outline = readonly PlanPoint[];
export type Height = number | ((spot: PlanPoint) => number);
type Corner = readonly [number, number, number];

const SHARP_TURN = Math.cos((35 * Math.PI) / 180);
const STRAIGHT_TURN = Math.cos((0.5 * Math.PI) / 180);
const SMOOTH_STEP = 2.5;

type Span = Readonly<{ before: PlanPoint; from: PlanPoint; to: PlanPoint; after: PlanPoint }>;

export function smoothOutline(points: Outline, { closed }: Readonly<{ closed: boolean }>): PlanPoint[] {
  const at = (index: number): PlanPoint | undefined => (closed ? points.at(index % points.length) : index < 0 ? undefined : points[index]);
  const spans = points.slice(closed ? 0 : 1).map((_, index): Span => {
    const [from, to] = [requirePresent(at(index), "span start"), requirePresent(at(index + 1), "span end")];
    return { before: neighbour(at(index - 1), from, to), from, to, after: neighbour(at(index + 2), to, from) };
  });
  return [...spans.flatMap(curvePoints), ...(closed ? [] : points.slice(-1))];
}

function neighbour(beyond: PlanPoint | undefined, corner: PlanPoint, inside: PlanPoint): PlanPoint {
  const straightOn = { x: 2 * corner.x - inside.x, z: 2 * corner.z - inside.z };
  if (beyond === undefined) return straightOn;
  return turnBetween(inside, corner, beyond) < SHARP_TURN ? straightOn : beyond;
}

function turnBetween(a: PlanPoint, b: PlanPoint, c: PlanPoint): number {
  const [inX, inZ, outX, outZ] = [b.x - a.x, b.z - a.z, c.x - b.x, c.z - b.z];
  return (inX * outX + inZ * outZ) / (Math.hypot(inX, inZ) * Math.hypot(outX, outZ));
}

function curvePoints({ before, from, to, after }: Span): PlanPoint[] {
  const isStraight = turnBetween(before, from, to) > STRAIGHT_TURN && turnBetween(from, to, after) > STRAIGHT_TURN;
  if (isStraight) return [from];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(length / SMOOTH_STEP));
  const slope = (a: PlanPoint, b: PlanPoint): PlanPoint => {
    const reach = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: ((b.x - a.x) * length) / reach, z: ((b.z - a.z) * length) / reach };
  };
  const [leave, arrive] = [slope(before, to), slope(from, after)];
  return Array.from({ length: steps }, (_, step) => {
    const t = step / steps;
    const [a, b, c, d] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, 3 * t ** 2 - 2 * t ** 3, t ** 3 - t ** 2];
    return { x: a * from.x + b * leave.x + c * to.x + d * arrive.x, z: a * from.z + b * leave.z + c * to.z + d * arrive.z };
  });
}

export type Band = Readonly<{ outline: Outline; bottom: number; top: Height; edge?: FacadeMaterial; underside?: FacadeMaterial }>;

export function addBand(kit: Kit, { outline, bottom, top, edge = "shingleSteel", underside = "cypress" }: Band): void {
  addWall(kit, { path: outline, closed: true, bottom, top, material: edge });
  addPlane(kit, { outline, height: top, material: "roof", facing: "up" });
  addPlane(kit, { outline, height: bottom, material: underside, facing: "down" });
}

export type Wall = Readonly<{ path: Outline; closed: boolean; bottom: number; top: Height; material: FacadeMaterial }>;

export function addWall(kit: Kit, { path, closed, bottom, top, material }: Wall): void {
  const flat = typeof top === "number" ? top : bottom + 1;
  const geometry = sweepGeometry({ path, closed, profile: [{ out: 0, y: bottom }, { out: 0, y: flat }] });
  kit.add(material, typeof top === "number" ? geometry : raisedTo(geometry, bottom, top));
}

const RAISED_ABOVE = 0.5;

function raisedTo(geometry: BufferGeometry, bottom: number, topAt: (spot: PlanPoint) => number): BufferGeometry {
  const raised = geometry.clone();
  const position = raised.getAttribute("position");
  const uv = raised.getAttribute("uv");
  for (let vertex = 0; vertex < position.count; vertex++) {
    if (position.getY(vertex) < bottom + RAISED_ABOVE) continue;
    const top = topAt({ x: position.getX(vertex), z: position.getZ(vertex) });
    position.setY(vertex, top);
    if (uv !== undefined) uv.setY(vertex, top);
  }
  return raised;
}

export type Plane = Readonly<{ outline: Outline; height: Height; material: FacadeMaterial; facing: "up" | "down" }>;

export function addPlane(kit: Kit, { outline, height, material, facing }: Plane): void {
  const contour = outline.map(({ x, z }) => new Vector2(x, z));
  const triangles = ShapeUtils.triangulateShape(contour, []).map((triangle): readonly [Corner, Corner, Corner] => {
    const cornerAt = (index: number): Corner => {
      const spot = requirePresent(outline[triangle[index] ?? -1], "outline corner");
      return [spot.x, typeof height === "number" ? height : height(spot), spot.z];
    };
    return [cornerAt(0), cornerAt(1), cornerAt(2)];
  });
  kit.add(material, trianglesGeometry(triangles.map((triangle) => (isFacingUp(triangle) === (facing === "up") ? triangle : reversed(triangle)))));
}

const isFacingUp = ([a, b, c]: readonly [Corner, Corner, Corner]): boolean => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0;
const reversed = ([a, b, c]: readonly [Corner, Corner, Corner]) => [a, c, b] as const;

function trianglesGeometry(triangles: readonly (readonly [Corner, Corner, Corner])[]): BufferGeometry {
  const geometry = quadsGeometry(triangles.map(([a, b, c]) => [a, b, c, a] as const));
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  for (let vertex = 0; vertex < position.count; vertex += 6) {
    for (let spare = 3; spare < 6; spare++) normal.setXYZ(vertex + spare, normal.getX(vertex), normal.getY(vertex), normal.getZ(vertex));
  }
  return geometry;
}

export type Overhang = Readonly<{ outline: Outline; without: Outline; spacing: number }>;
const LIGHT = { radius: 0.13, sides: 10, below: 0.02, fromEdge: 0.7 } as const;

export function downlightSpots({ outline, without, spacing }: Overhang): PlanPoint[] {
  const [ring, rooms] = [outline, without].map((points) => points.map(({ x, z }) => [x, z] as const)) as [(readonly [number, number])[], (readonly [number, number])[]];
  const [xs, zs] = [outline.map(({ x }) => x), outline.map(({ z }) => z)];
  const [west, north] = [Math.min(...xs), Math.min(...zs)];
  const columns = Math.ceil((Math.max(...xs) - west) / spacing);
  const rows = Math.ceil((Math.max(...zs) - north) / spacing);
  const isUnder = ({ x, z }: PlanPoint): boolean =>
    [[0, 0], [LIGHT.fromEdge, 0], [-LIGHT.fromEdge, 0], [0, LIGHT.fromEdge], [0, -LIGHT.fromEdge]].every(([dx = 0, dz = 0]) => isInsideRing(ring, x + dx, z + dz));
  return Array.from({ length: rows * columns }, (_, index) => {
    const row = Math.floor(index / columns);
    return { x: west + ((index % columns) + (row % 2 === 0 ? 0.25 : 0.75)) * spacing, z: north + (row + 0.5) * spacing };
  }).filter((spot) => isUnder(spot) && !isInsideRing(rooms, spot.x, spot.z));
}

export function addDownlights(kit: Kit, height: number, overhang: Overhang): void {
  for (const { x, z } of downlightSpots(overhang)) {
    kit.add("downlight", new CircleGeometry(LIGHT.radius, LIGHT.sides), new Matrix4().makeTranslation(x, height - LIGHT.below, z).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  }
}

export type GlassRibbon = Readonly<{ path: Outline; bottom: number; top: number; bay: number; glass?: FacadeMaterial; post?: FacadeMaterial }>;
const POST = { wide: 0.07, deep: 0.16 } as const;
const RAIL_HIGH = 0.08;

export function addGlassRibbon(kit: Kit, { path, bottom, top, bay, glass = "clearGlass", post: postMaterial = "steel" }: GlassRibbon): void {
  addWall(kit, { path, closed: false, bottom, top, material: glass });
  for (const [low, high] of [[bottom, bottom + RAIL_HIGH], [top - RAIL_HIGH, top]] as const) {
    kit.add(postMaterial, sweepGeometry({ path, closed: false, profile: [{ out: 0, y: low }, { out: POST.deep / 2, y: low }, { out: POST.deep / 2, y: high }, { out: 0, y: high }] }));
  }
  path.slice(1).forEach((to, index) => {
    const frame = facadeFrame(requirePresent(path[index], "ribbon point"), to);
    const bays = Math.max(1, Math.ceil(frame.width / bay - 1e-6));
    for (let post = index === path.length - 2 ? 0 : 1; post <= bays; post++) {
      kit.add(postMaterial, new BoxGeometry(POST.wide, top - bottom, POST.deep), placedIn(frame, (post * frame.width) / bays, (bottom + top) / 2, 0));
    }
  });
}

export type Columns = Readonly<{ spots: readonly PlanPoint[]; radius: number; bottom: number; top: number; material: FacadeMaterial }>;
const COLUMN_SIDES = 20;

export function addRoundColumns(kit: Kit, { spots, radius, bottom, top, material }: Columns): void {
  for (const { x, z } of spots) kit.add(material, new CylinderGeometry(radius, radius, top - bottom, COLUMN_SIDES), new Matrix4().makeTranslation(x, (bottom + top) / 2, z));
}
