import RAPIER from "@dimforge/rapier3d-compat";
import type { Collider, World } from "@dimforge/rapier3d-compat";
import type { HeightGrid } from "../world/heightGrid";
import { isInsideRing } from "../world/rings";
import { boundsOf, FENCE_HEIGHT } from "./solids";
import type { Fence, Post, Slab, Solid, Wall } from "./solids";

export const CELL_METERS = 32;
const HALF_SAMPLE = 0.5;
const SLAB_THICKNESS = 0.3;
const FENCE_HALF = 0.04;
const KEPT_CELLS = 2;
const LOADED_CELLS = 1;
const NUDGES = 3;

type Plan = Readonly<{ x: number; z: number }>;
type Upright = Readonly<{ radius: number; foot: number; head: number }>;
export type NearbySolids = Readonly<{ gather: (x: number, z: number) => void; wallsAround: (x: number, z: number) => Collider[]; isWithin: (wall: Collider, spot: Plan, margin: number) => boolean; isUnderfoot: (collider: Collider) => boolean; clearOf: (spot: Plan, body: Upright) => Plan }>;

export function createNearbySolids(world: World, terrain: HeightGrid, solids: readonly Solid[]): NearbySolids {
  const { west, north } = terrain.area;
  const index = new Map<string, Solid[]>();
  for (const solid of solids) {
    for (const key of cellsUnder(solid, { west, north })) index.set(key, [...(index.get(key) ?? []), solid]);
  }
  const grounds = new Map<string, Collider>();
  const standing = new Map<Solid, Collider>();
  const wallOf = new Map<number, Wall>();
  const upright = new Set<number>();
  let center = "";

  function add(key: string, column: number, row: number): void {
    if (grounds.has(key)) return;
    grounds.set(key, world.createCollider(groundPatch(terrain, column, row)));
    for (const solid of index.get(key) ?? []) {
      if (standing.has(solid)) continue;
      const shape = shapeOf(solid);
      if (shape === null) continue;
      const collider = world.createCollider(shape);
      standing.set(solid, collider);
      if (solid.kind !== "slab") upright.add(collider.handle);
      if (solid.kind === "wall") wallOf.set(collider.handle, solid);
    }
  }

  function forget(column: number, row: number): void {
    const isKept = (key: string): boolean => {
      const [c = 0, r = 0] = key.split(",").map(Number);
      return Math.abs(c - column) <= KEPT_CELLS && Math.abs(r - row) <= KEPT_CELLS;
    };
    for (const [key, ground] of grounds) {
      if (isKept(key)) continue;
      world.removeCollider(ground, false);
      grounds.delete(key);
    }
    const needed = new Set([...grounds.keys()].flatMap((key) => index.get(key) ?? []));
    for (const [solid, collider] of standing) {
      if (needed.has(solid)) continue;
      wallOf.delete(collider.handle);
      upright.delete(collider.handle);
      world.removeCollider(collider, false);
      standing.delete(solid);
    }
  }

  return {
    gather: (x, z) => {
      const [column, row] = [cellOf(x, west), cellOf(z, north)];
      if (center === `${column},${row}`) return;
      center = `${column},${row}`;
      forget(column, row);
      for (let right = -LOADED_CELLS; right <= LOADED_CELLS; right++) {
        for (let down = -LOADED_CELLS; down <= LOADED_CELLS; down++) add(`${column + right},${row + down}`, column + right, row + down);
      }
      world.step();
    },
    wallsAround: (x, z) => [...standing].filter(([solid]) => solid.kind === "wall" && isInsideRing(solid.ring, x, z)).map(([, collider]) => collider),
    clearOf: (spot, body) => {
      const beside = [...standing.keys()].filter((solid): solid is Wall | Post => (solid.kind === "wall" || solid.kind === "post") && solid.top > body.foot && solid.foot < body.head);
      return Array.from({ length: NUDGES }).reduce<Plan>((at) => beside.reduce<Plan>((moved, solid) => pushedFrom(solid, moved, body.radius), at), spot);
    },
    isUnderfoot: ({ handle }) => !upright.has(handle),
    isWithin: ({ handle }, spot, margin) => {
      const wall = wallOf.get(handle);
      if (wall === undefined) return false;
      const [x, z] = nearestOnRing(wall.ring, spot);
      return isInsideRing(wall.ring, spot.x, spot.z) || Math.hypot(x - spot.x, z - spot.z) < margin;
    },
  };
}

function pushedFrom(solid: Wall | Post, spot: Plan, radius: number): Plan {
  if (solid.kind === "wall" && isInsideRing(solid.ring, spot.x, spot.z)) return spot;
  const [nearX, nearZ] = solid.kind === "post" ? [solid.x, solid.z] : nearestOnRing(solid.ring, spot);
  const reach = radius + (solid.kind === "post" ? solid.radius : 0);
  const gap = Math.hypot(spot.x - nearX, spot.z - nearZ);
  if (gap >= reach) return spot;
  const [outX, outZ] = gap === 0 ? [1, 0] : [(spot.x - nearX) / gap, (spot.z - nearZ) / gap];
  return { x: nearX + outX * reach, z: nearZ + outZ * reach };
}

function nearestOnRing(ring: Wall["ring"], { x, z }: Plan): readonly [number, number] {
  const points = ring.map((from, index): readonly [number, number] => {
    const to = ring[(index + 1) % ring.length] ?? from;
    const [east, south] = [to[0] - from[0], to[1] - from[1]];
    const share = Math.min(1, Math.max(0, ((x - from[0]) * east + (z - from[1]) * south) / (east * east + south * south || 1)));
    return [from[0] + east * share, from[1] + south * share];
  });
  return points.reduce((best, point) => (Math.hypot(point[0] - x, point[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? point : best));
}

const cellOf = (at: number, origin: number): number => Math.floor((at - origin - HALF_SAMPLE) / CELL_METERS);

function cellsUnder(solid: Solid, { west, north }: Readonly<{ west: number; north: number }>): string[] {
  const bounds = boundsOf(solid);
  const [firstColumn, lastColumn, firstRow, lastRow] = [cellOf(bounds.west, west), cellOf(bounds.east, west), cellOf(bounds.north, north), cellOf(bounds.south, north)];
  return Array.from({ length: lastColumn - firstColumn + 1 }, (_, right) => firstColumn + right)
    .flatMap((column) => Array.from({ length: lastRow - firstRow + 1 }, (_, down) => `${column},${firstRow + down}`));
}

function groundPatch({ area, heightAt }: HeightGrid, column: number, row: number): RAPIER.ColliderDesc {
  const [left, top] = [area.west + HALF_SAMPLE + column * CELL_METERS, area.north + HALF_SAMPLE + row * CELL_METERS];
  const side = CELL_METERS + 1;
  const heights = Float32Array.from({ length: side * side }, (_, index) => heightAt(left + Math.floor(index / side), top + (index % side)));
  return RAPIER.ColliderDesc.heightfield(CELL_METERS, CELL_METERS, heights, { x: CELL_METERS, y: 1, z: CELL_METERS }).setTranslation(left + CELL_METERS / 2, 0, top + CELL_METERS / 2);
}

function shapeOf(solid: Solid): RAPIER.ColliderDesc | null {
  if (solid.kind === "post") return RAPIER.ColliderDesc.cylinder((solid.top - solid.foot) / 2, solid.radius).setTranslation(solid.x, (solid.top + solid.foot) / 2, solid.z);
  if (solid.kind === "wall") return standingWall(solid);
  return solid.kind === "slab" ? prism(solid, { half: solid.width / 2, below: SLAB_THICKNESS, above: 0 }) : prism(solid, { half: FENCE_HALF, below: SLAB_THICKNESS, above: FENCE_HEIGHT });
}

function standingWall({ ring, foot, top }: Wall): RAPIER.ColliderDesc {
  const corners = ring.flatMap(([x, z]) => [x, foot, z, x, top, z]);
  const faces = ring.flatMap((_, index) => {
    const [here, next] = [index * 2, ((index + 1) % ring.length) * 2];
    return [here, next, here + 1, next, next + 1, here + 1];
  });
  return RAPIER.ColliderDesc.trimesh(Float32Array.from(corners), Uint32Array.from(faces));
}

function prism({ from, to }: Slab | Fence, { half, below, above }: Readonly<{ half: number; below: number; above: number }>): RAPIER.ColliderDesc | null {
  const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  const [outX, outZ] = [(-(to.z - from.z) / long) * half, ((to.x - from.x) / long) * half];
  const corners = [from, to].flatMap(({ x, y, z }) => [-1, 1].flatMap((side) => [-below, above].flatMap((lift) => [x + outX * side, y + lift, z + outZ * side])));
  return RAPIER.ColliderDesc.convexHull(Float32Array.from(corners));
}
