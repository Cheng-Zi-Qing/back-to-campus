import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from "three";
import { InvariantError, requirePresent } from "../invariant";
import type { FacadeMaterial, Kit } from "./facade";
import { LAID_UV, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

type Spot = readonly [along: number, height: number];
type End = Readonly<{ at: number; slope: number }>;
export type LeaningPlane = Readonly<{ from: PlanPoint; to: PlanPoint; foot: number; lean: number }>;
export type PlankedWall = LeaningPlane & Readonly<{ heightAt: (along: number) => number; start: End; end: End; peaks: readonly number[]; spread: number }>;
export type PlankZone = Readonly<{ outline: readonly Spot[]; isSlanted: boolean }>;
const STEP = 0.8;

export function pointOnPlanes({ from, to, foot, lean }: LeaningPlane, [along, height]: Spot, out = 0): Vector3 {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [x, z] = [(to.x - from.x) / length, (to.z - from.z) / length];
  const slant = Math.hypot(1, lean);
  const inward = lean * height - out / slant;
  return new Vector3(from.x + x * along - z * inward, foot + height + (out * lean) / slant, from.z + z * along + x * inward);
}

const topOf = ({ heightAt }: PlankedWall, { at, slope }: End): Spot => {
  const near = heightAt(at);
  const height = heightAt(at + slope * near);
  return [at + slope * height, height];
};

function crestBetween({ heightAt }: PlankedWall, low: number, high: number): readonly Spot[] {
  const count = Math.max(1, Math.round((high - low) / STEP));
  return Array.from({ length: count - 1 }, (_, index) => low + ((index + 1) * (high - low)) / count).map((along) => [along, heightAt(along)] as const);
}

export function plankZones(wall: PlankedWall): readonly PlankZone[] {
  const { start, end, peaks, spread, heightAt } = wall;
  const triangles = peaks.map((along) => ({ along, height: heightAt(along), low: along - spread * heightAt(along), high: along + spread * heightAt(along) }));
  const outside = triangles.find(({ low, high }) => low < start.at || high > end.at);
  if (outside !== undefined) throw new InvariantError(`The planked triangle at ${outside.along} reaches over the end of its wall`);
  const [first, last] = [topOf(wall, start), topOf(wall, end)];
  const zones: PlankZone[] = [];
  let left: readonly Spot[] = [first, [start.at, 0]];
  triangles.forEach(({ along, height, low, high }, index) => {
    const next = triangles[index + 1];
    const peak: Spot = [along, height];
    const previous = requirePresent(left[0], "crest before a triangle");
    const isJoined = left.length === 1 || requirePresent(left[left.length - 1], "foot before a triangle")[1] > 0;
    zones.push({ isSlanted: false, outline: [...left, ...(isJoined ? [] : [[low, 0] as const]), peak, ...crestBetween(wall, previous[0], along).toReversed()] });
    const meets = next !== undefined && next.low < high;
    const joint = meets ? (along - next.along + spread * (height + next.height)) / (2 * spread) : 0;
    const cross: Spot = [along + spread * (height - joint), joint];
    zones.push({ isSlanted: true, outline: meets ? [peak, [low, 0], [next.low, 0], cross] : [peak, [low, 0], [high, 0]] });
    left = [peak, cross];
  });
  const previous = requirePresent(left[0], "last crest");
  return [...zones, { isSlanted: false, outline: [...left, [end.at, 0], last, ...crestBetween(wall, previous[0], last[0]).toReversed()] }];
}

export function addPlankedWall(kit: Kit, wall: PlankedWall, material: FacadeMaterial): void {
  for (const zone of plankZones(wall)) kit.add(material, zoneGeometry(wall, zone));
}

export function plankUv({ lean, spread }: Pick<PlankedWall, "lean" | "spread">, [along, height]: Spot, isSlanted: boolean): readonly [number, number] {
  const slant = Math.hypot(1, lean);
  const turn = isSlanted ? Math.atan2(spread, slant) : 0;
  const [u, v] = [-along, height * slant];
  return [u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn)];
}

function leftToRightFromBelow(outline: LeaningSlab["outline"]): LeaningSlab["outline"] {
  const [a, b, c, d] = outline;
  const doubleArea = (c[0] - a[0]) * (d[1] - b[1]) - (d[0] - b[0]) * (c[1] - a[1]);
  return doubleArea < 0 ? [b, a, d, c] : outline;
}

export type LeaningSlab = Readonly<{ outline: readonly [Spot, Spot, Spot, Spot]; back: number; front: number; material: FacadeMaterial }>;
export function addLeaningSlab(kit: Kit, plane: LeaningPlane, { outline: corners, back, front, material }: LeaningSlab): void {
  const outline = leftToRightFromBelow(corners);
  const at = (spot: Spot, out: number) => {
    const { x, y, z } = pointOnPlanes(plane, spot, out);
    return [x, y, z] as const;
  };
  const face = (out: number) => outline.map((spot) => at(spot, out));
  const [outer, inner] = [face(front), face(back)];
  const corner = (ring: typeof outer, index: number) => requirePresent(ring[index % ring.length], "corner of a leaning slab");
  const sides = outline.map((_, index) => [corner(inner, index), corner(inner, index + 1), corner(outer, index + 1), corner(outer, index)] as const);
  kit.add(material, quadsGeometry([[corner(outer, 1), corner(outer, 0), corner(outer, 3), corner(outer, 2)], [corner(inner, 0), corner(inner, 1), corner(inner, 2), corner(inner, 3)], ...sides]));
}

function zoneGeometry(wall: PlankedWall, { outline, isSlanted }: PlankZone): BufferGeometry {
  const flat = outline.map(([along, height]) => new Vector2(-along, height));
  const corners = ShapeUtils.triangulateShape(flat, []).flatMap((triangle) => {
    const [a = 0, b = 0, c = 0] = triangle;
    const [one, two, three] = [a, b, c].map((corner) => requirePresent(flat[corner], "corner of a planked zone"));
    const isTurned = one !== undefined && two !== undefined && three !== undefined && two.clone().sub(one).cross(three.clone().sub(one)) < 0;
    return isTurned ? [a, c, b] : [a, b, c];
  });
  const spots = corners.map((corner) => requirePresent(outline[corner], "corner of a planked zone"));
  const normal = pointOnPlanes(wall, [0, 0], 1).sub(pointOnPlanes(wall, [0, 0]));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(spots.flatMap((spot) => pointOnPlanes(wall, spot).toArray()), 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(spots.flatMap(() => normal.toArray()), 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(spots.flatMap((spot) => plankUv(wall, spot, isSlanted)), 2));
  geometry.userData = { [LAID_UV]: true };
  return geometry;
}
