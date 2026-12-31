import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import { requirePresent } from "../invariant";
import { isInsideRing } from "../world/rings";
import { drapedHeight, GROUND_CELL } from "../world/streets/drape";
import type { HeightAt } from "../world/streets/drape";
import type { FacadeMaterial, Kit } from "./facade";
import type { PlanPoint } from "./parts";

export type DrapedBed = Readonly<{ outline: readonly PlanPoint[]; heightAt: HeightAt; lift: number; material: FacadeMaterial }>;
export type Planting = Readonly<{ outline: readonly PlanPoint[]; apart: number; fromEdge: number }>;
const EDGES_ON_THE_CELLS = { west: 0, east: 0, north: 0, south: 0 } as const;
export const LIFT_OVER_LAWN = 0.08;
const SLIVER = 1e-7;
const PROBES = 12;
const JITTER = 0.55;

export const drawnGround = (heightAt: HeightAt): HeightAt => drapedHeight({ area: EDGES_ON_THE_CELLS, heightAt });

export function addDrapedBed(kit: Kit, { outline, heightAt, lift, material }: DrapedBed): void {
  kit.add(material, drapedGeometry({ outline, heightAt, lift }));
}

export function drapedGeometry({ outline, heightAt, lift }: Omit<DrapedBed, "material">): BufferGeometry {
  const groundAt = drawnGround(heightAt);
  const pieces = triangles(outline).flatMap((bed) => cellsUnder(bed).flatMap((half) => triangles(clipped(bed, half))));
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pieces.flat().flatMap(({ x, z }) => [x, groundAt(x, z) + lift, z]), 3));
  geometry.computeVertexNormals();
  return geometry;
}

type Triangle = readonly [PlanPoint, PlanPoint, PlanPoint];
const turnOf = (a: PlanPoint, b: PlanPoint, c: PlanPoint): number => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);

function triangles(outline: readonly PlanPoint[]): readonly Triangle[] {
  if (outline.length < 3) return [];
  return ShapeUtils.triangulateShape(outline.map(({ x, z }) => new Vector2(x, z)), [])
    .map((corners) => corners.map((corner) => requirePresent(outline[corner], "bed corner")) as unknown as Triangle)
    .filter(([a, b, c]) => Math.abs(turnOf(a, b, c)) > SLIVER)
    .map(([a, b, c]) => (turnOf(a, b, c) < 0 ? [a, b, c] : [a, c, b]));
}

function cellsUnder(bed: Triangle): readonly Triangle[] {
  const range = (values: readonly number[]): readonly number[] => {
    const first = Math.floor(Math.min(...values) / GROUND_CELL);
    const last = Math.ceil(Math.max(...values) / GROUND_CELL);
    return Array.from({ length: last - first }, (_, index) => (first + index) * GROUND_CELL);
  };
  return range(bed.map(({ x }) => x)).flatMap((left) => range(bed.map(({ z }) => z)).flatMap((top): Triangle[] => {
    const [right, bottom] = [left + GROUND_CELL, top + GROUND_CELL];
    const [topRight, bottomLeft] = [{ x: right, z: top }, { x: left, z: bottom }];
    return [[{ x: left, z: top }, bottomLeft, topRight], [{ x: right, z: bottom }, topRight, bottomLeft]];
  }));
}

function clipped(shape: readonly PlanPoint[], by: Triangle): readonly PlanPoint[] {
  return by.reduce<readonly PlanPoint[]>((left, from, index) => {
    const to = requirePresent(by[(index + 1) % by.length], "cell corner");
    return left.flatMap((spot, corner) => {
      const before = requirePresent(left.at(corner - 1), "clip corner");
      const [now, then] = [turnOf(from, to, spot), turnOf(from, to, before)];
      const crossing = { x: before.x + ((spot.x - before.x) * then) / (then - now), z: before.z + ((spot.z - before.z) * then) / (then - now) };
      if (now <= 0) return then <= 0 ? [spot] : [crossing, spot];
      return then <= 0 && then !== now ? [crossing] : [];
    });
  }, shape);
}

const unevenAt = (seed: number): number => {
  const wild = Math.sin(seed * 12.9898) * 43758.5453;
  return wild - Math.floor(wild);
};

export function spotsInBed({ outline, apart, fromEdge }: Planting): readonly PlanPoint[] {
  const ring = outline.map(({ x, z }) => [x, z] as const);
  const [xs, zs] = [outline.map(({ x }) => x), outline.map(({ z }) => z)];
  const [west, north] = [Math.min(...xs), Math.min(...zs)];
  const [columns, rows] = [Math.ceil((Math.max(...xs) - west) / apart), Math.ceil((Math.max(...zs) - north) / apart)];
  const isClear = ({ x, z }: PlanPoint): boolean => Array.from({ length: PROBES }, (_, probe) => (probe * 2 * Math.PI) / PROBES).every((angle) => isInsideRing(ring, x + Math.cos(angle) * fromEdge, z + Math.sin(angle) * fromEdge));
  return Array.from({ length: columns * rows }, (_, index) => ({
    x: west + ((index % columns) + 0.5 + (unevenAt(index + 0.3) - 0.5) * JITTER) * apart,
    z: north + (Math.floor(index / columns) + 0.5 + (unevenAt(index + 0.7) - 0.5) * JITTER) * apart,
  })).filter(isClear);
}
