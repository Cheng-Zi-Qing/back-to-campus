import { requirePresent } from "../invariant";
import type { Deck } from "../world/bridges";
import { addPlane } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { northSideEastward, offsetPath, quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type KerbedBed = Readonly<{ outline: readonly PlanPoint[]; groundAt: (spot: PlanPoint) => number; high: number; thick: number; kerb?: FacadeMaterial; soil?: FacadeMaterial; isDraped?: boolean }>;
const SUNK = 0.3;
export const SOIL_BELOW = 0.04;
const STRIP = 1;
const DRAPED_EVERY = 0.5;
const INSIDE = 1e-4;

export function addKerbedBed(kit: Kit, { outline: corners, groundAt, high, thick, kerb = "concrete", soil = "darkTimber", isDraped = false }: KerbedBed): void {
  const outline = northSideEastward(corners);
  const inner = offsetPath(outline, true, -thick);
  const topAt = (spot: PlanPoint): number => groundAt(spot) + high;
  const corner = (path: readonly PlanPoint[], index: number, lift: number): readonly [number, number, number] => {
    const spot = requirePresent(path[index % path.length], "bed corner");
    return [spot.x, topAt(spot) + lift, spot.z];
  };
  const quads = outline.flatMap((_, index) => {
    const next = index + 1;
    return [
      [corner(outline, next, -SUNK), corner(outline, index, -SUNK), corner(outline, index, 0), corner(outline, next, 0)],
      [corner(outline, next, 0), corner(outline, index, 0), corner(inner, index, 0), corner(inner, next, 0)],
      [corner(inner, index, -SUNK), corner(inner, next, -SUNK), corner(inner, next, 0), corner(inner, index, 0)],
    ] as const;
  });
  kit.add(kerb, quadsGeometry(quads));
  const soilAt = (spot: PlanPoint): number => topAt(spot) - SOIL_BELOW;
  if (isDraped) kit.add(soil, quadsGeometry(drapedOver(inner, soilAt)));
  else addPlane(kit, { outline: inner, height: soilAt, material: soil, facing: "up" });
}

export const bedFloors = (outline: readonly PlanPoint[], soilAt: (spot: PlanPoint) => number): readonly Deck[] => floorsInside(outline, soilAt).map((floor) => ({ ...floor, isBed: true }));

export function floorsInside(outline: readonly PlanPoint[], heightAt: (spot: PlanPoint) => number): readonly Deck[] {
  const [west, east] = [Math.min(...outline.map(({ x }) => x)), Math.max(...outline.map(({ x }) => x))];
  const strips = Math.ceil((east - west) / STRIP);
  const width = (east - west) / strips;
  return Array.from({ length: strips }, (_, strip) => west + (strip + 0.5) * width).flatMap((x) => {
    const sides = crossingsAt(outline, x);
    return sides.filter((_, index) => index % 2 === 0).map((north, pair): Deck => {
      const south = requirePresent(sides[pair * 2 + 1], "far side of a bed");
      return { kind: "path", isFloor: true, width, edges: { left: "none", right: "none" }, points: [north, south].map((z) => ({ x, y: heightAt({ x, z }), z })) };
    });
  });
}

type Corner = readonly [x: number, y: number, z: number];
function drapedOver(outline: readonly PlanPoint[], soilAt: (spot: PlanPoint) => number): readonly (readonly [Corner, Corner, Corner, Corner])[] {
  const [west, east] = [Math.min(...outline.map(({ x }) => x)), Math.max(...outline.map(({ x }) => x))];
  const evenly = Array.from({ length: Math.ceil((east - west) / DRAPED_EVERY) }, (_, step) => west + step * DRAPED_EVERY);
  const cuts = [...new Set([...evenly, ...outline.map(({ x }) => x)])].toSorted((a, b) => a - b);
  return cuts.slice(1).flatMap((right, index) => {
    const left = requirePresent(cuts[index], "left edge of a strip");
    if (right - left < 2 * INSIDE) return [];
    const [near, far] = [crossingsAt(outline, left + INSIDE), crossingsAt(outline, right - INSIDE)];
    return near.flatMap((north, side) => (side % 2 === 1 ? [] : drapedStrip([left, north, near[side + 1] ?? north], [right, far[side] ?? north, far[side + 1] ?? north], soilAt)));
  });
}

type Side = readonly [x: number, north: number, south: number];
function drapedStrip(left: Side, right: Side, soilAt: (spot: PlanPoint) => number): readonly (readonly [Corner, Corner, Corner, Corner])[] {
  const rows = Math.max(1, Math.ceil(Math.max(left[2] - left[1], right[2] - right[1]) / DRAPED_EVERY));
  const cornerOn = ([x, north, south]: Side, row: number): Corner => {
    const z = north + ((south - north) * row) / rows;
    return [x, soilAt({ x, z }), z];
  };
  return Array.from({ length: rows }, (_, row) => [cornerOn(left, row), cornerOn(left, row + 1), cornerOn(right, row + 1), cornerOn(right, row)] as const);
}

function crossingsAt(outline: readonly PlanPoint[], x: number): readonly number[] {
  return outline.flatMap((to, index) => {
    const from = requirePresent(outline.at(index - 1), "bed corner");
    return from.x > x === to.x > x ? [] : [from.z + ((x - from.x) / (to.x - from.x)) * (to.z - from.z)];
  }).toSorted((a, b) => a - b);
}
