import RAPIER from "@dimforge/rapier3d-compat";
import type { Collider, World } from "@dimforge/rapier3d-compat";
import type { HeightGrid } from "../world/heightGrid";
import { isWalledIn, standingSides } from "../world/buildings/passages";
import { boundsOf, FENCE_HEIGHT } from "./solids";
import type { Crown } from "../world/crowns";
import type { Fence, Kerb, Post, Shape, Slab, Solid, Wall } from "./solids";

export const CELL_METERS = 32;
const SLAB_THICKNESS = 0.3;
const FENCE_HALF = 0.04;
const KEPT_CELLS = 2;
const LOADED_CELLS = 1;
const NUDGES = 3;

type Plan = Readonly<{ x: number; z: number }>;
type Upright = Readonly<{ radius: number; foot: number; head: number }>;
export type NearbySolids = Readonly<{ learn: (solids: readonly Solid[]) => void; gather: (x: number, z: number) => void; wallsAround: (x: number, z: number) => Collider[]; isWithin: (wall: Collider, spot: Plan, margin: number) => boolean; isUnderfoot: (collider: Collider) => boolean; isGround: (collider: Collider) => boolean; hidesView: (collider: Collider) => boolean; isCrown: (collider: Collider) => boolean; clearOf: (spot: Plan, body: Upright) => Plan }>;

export function createNearbySolids(world: World, terrain: HeightGrid, solids: readonly Solid[]): NearbySolids {
  const { west, north } = terrain.area;
  const index = new Map<string, Solid[]>();
  const grounds = new Map<string, Collider>();
  const standing = new Map<Solid, Collider>();
  const wallOf = new Map<number, Wall>();
  const upright = new Set<number>();
  const crowns = new Set<number>();
  let center = "";

  function add(key: string, column: number, row: number): void {
    if (grounds.has(key)) return;
    grounds.set(key, world.createCollider(groundPatch(terrain, column, row)));
    raise(key);
  }

  function note(added: readonly Solid[]): ReadonlySet<string> {
    const touched = added.flatMap((solid) => cellsUnder(solid, { west, north }).map((key) => ({ key, solid })));
    for (const { key, solid } of touched) index.set(key, [...(index.get(key) ?? []), solid]);
    return new Set(touched.map(({ key }) => key));
  }

  function raise(key: string): void {
    for (const solid of index.get(key) ?? []) {
      if (standing.has(solid)) continue;
      const shape = shapeOf(solid);
      if (shape === null) continue;
      const collider = world.createCollider(shape);
      standing.set(solid, collider);
      if (solid.kind !== "slab" && solid.kind !== "kerb" && solid.kind !== "shape") upright.add(collider.handle);
      if (solid.kind === "crown") crowns.add(collider.handle);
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
      crowns.delete(collider.handle);
      world.removeCollider(collider, false);
      standing.delete(solid);
    }
  }

  note(solids);
  return {
    learn: (added) => {
      for (const key of note(added)) if (grounds.has(key)) raise(key);
    },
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
    wallsAround: (x, z) => [...standing].filter(([solid]) => solid.kind === "wall" && isWalledIn(solid, x, z)).map(([, collider]) => collider),
    clearOf: (spot, body) => {
      const beside = [...standing.keys()].filter((solid): solid is Wall | Post => (solid.kind === "wall" || solid.kind === "post") && solid.top > body.foot && solid.foot < body.head);
      return Array.from({ length: NUDGES }).reduce<Plan>((at) => beside.reduce<Plan>((moved, solid) => pushedFrom(solid, moved, body.radius), at), spot);
    },
    isGround: ({ handle }) => [...grounds.values()].some((ground) => ground.handle === handle),
    hidesView: ({ handle }) => !upright.has(handle) || wallOf.has(handle),
    isCrown: ({ handle }) => crowns.has(handle),
    isUnderfoot: ({ handle }) => !upright.has(handle),
    isWithin: ({ handle }, spot, margin) => {
      const wall = wallOf.get(handle);
      if (wall === undefined) return false;
      const [x, z] = nearestOnWall(wall, spot);
      return isWalledIn(wall, spot.x, spot.z) || Math.hypot(x - spot.x, z - spot.z) < margin;
    },
  };
}

function pushedFrom(solid: Wall | Post, spot: Plan, radius: number): Plan {
  if (solid.kind === "wall" && isWalledIn(solid, spot.x, spot.z)) return spot;
  const [nearX, nearZ] = solid.kind === "post" ? [solid.x, solid.z] : nearestOnWall(solid, spot);
  const reach = radius + (solid.kind === "post" ? solid.radius : 0);
  const gap = Math.hypot(spot.x - nearX, spot.z - nearZ);
  if (gap >= reach) return spot;
  const [outX, outZ] = gap === 0 ? [1, 0] : [(spot.x - nearX) / gap, (spot.z - nearZ) / gap];
  return { x: nearX + outX * reach, z: nearZ + outZ * reach };
}

function nearestOnWall(wall: Wall, { x, z }: Plan): readonly [number, number] {
  const points = standingSides(wall).map(([from, to]): readonly [number, number] => {
    const [east, south] = [to[0] - from[0], to[1] - from[1]];
    const share = Math.min(1, Math.max(0, ((x - from[0]) * east + (z - from[1]) * south) / (east * east + south * south || 1)));
    return [from[0] + east * share, from[1] + south * share];
  });
  return points.reduce((best, point) => (Math.hypot(point[0] - x, point[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? point : best));
}

const cellOf = (at: number, origin: number): number => Math.floor((at - origin) / CELL_METERS);

function cellsUnder(solid: Solid, { west, north }: Readonly<{ west: number; north: number }>): string[] {
  const bounds = boundsOf(solid);
  const [firstColumn, lastColumn, firstRow, lastRow] = [cellOf(bounds.west, west), cellOf(bounds.east, west), cellOf(bounds.north, north), cellOf(bounds.south, north)];
  return Array.from({ length: lastColumn - firstColumn + 1 }, (_, right) => firstColumn + right)
    .flatMap((column) => Array.from({ length: lastRow - firstRow + 1 }, (_, down) => `${column},${firstRow + down}`));
}

function groundPatch({ area, heightAt }: HeightGrid, column: number, row: number): RAPIER.ColliderDesc {
  const [left, top] = [area.west + column * CELL_METERS, area.north + row * CELL_METERS];
  const side = CELL_METERS + 1;
  const heights = Float32Array.from({ length: side * side }, (_, index) => heightAt(left + Math.floor(index / side), top + (index % side)));
  return RAPIER.ColliderDesc.heightfield(CELL_METERS, CELL_METERS, heights, { x: CELL_METERS, y: 1, z: CELL_METERS }).setTranslation(left + CELL_METERS / 2, 0, top + CELL_METERS / 2);
}

function shapeOf(solid: Solid): RAPIER.ColliderDesc | null {
  if (solid.kind === "post") return RAPIER.ColliderDesc.cylinder((solid.top - solid.foot) / 2, solid.radius).setTranslation(solid.x, (solid.top + solid.foot) / 2, solid.z);
  if (solid.kind === "wall") return standingWall(solid);
  if (solid.kind === "kerb") return kerbStrip(solid);
  if (solid.kind === "crown") return leavesOf(solid);
  if (solid.kind === "shape") return asDrawn(solid);
  return solid.kind === "slab" ? prism(solid, { half: solid.width / 2, below: SLAB_THICKNESS, above: 0 }) : prism(solid, { half: FENCE_HALF, below: SLAB_THICKNESS, above: FENCE_HEIGHT });
}

const asDrawn = ({ corners }: Shape): RAPIER.ColliderDesc => RAPIER.ColliderDesc.trimesh(corners, Uint32Array.from({ length: corners.length / 3 }, (_, corner) => corner));

const leavesOf = ({ corners }: Crown): RAPIER.ColliderDesc | null => RAPIER.ColliderDesc.convexHull(Float32Array.from(corners().flat()));

const KERB_CORNERS = 4;
function kerbStrip({ sections }: Kerb): RAPIER.ColliderDesc | null {
  if (sections.length < 2) return null;
  const corners = sections.flatMap(({ foot, lip, back, end }) => [foot, lip, back, end].flat());
  const faces = sections.slice(1).flatMap((_, index) => [0, 1, 2].flatMap((corner) => {
    const [from, to] = [index * KERB_CORNERS + corner, (index + 1) * KERB_CORNERS + corner];
    return [from, to, to + 1, from, to + 1, from + 1];
  }));
  return RAPIER.ColliderDesc.trimesh(Float32Array.from(corners), Uint32Array.from(faces));
}

function standingWall(wall: Wall): RAPIER.ColliderDesc {
  const { foot, top } = wall;
  const sides = standingSides(wall);
  const corners = sides.flatMap(([[fromX, fromZ], [toX, toZ]]) => [fromX, foot, fromZ, fromX, top, fromZ, toX, foot, toZ, toX, top, toZ]);
  const faces = sides.flatMap((_, index) => [0, 2, 1, 2, 3, 1].map((corner) => index * 4 + corner));
  return RAPIER.ColliderDesc.trimesh(Float32Array.from(corners), Uint32Array.from(faces));
}

function prism({ from, to }: Slab | Fence, { half, below, above }: Readonly<{ half: number; below: number; above: number }>): RAPIER.ColliderDesc | null {
  const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  const [outX, outZ] = [(-(to.z - from.z) / long) * half, ((to.x - from.x) / long) * half];
  const corners = [from, to].flatMap(({ x, y, z }) => [-1, 1].flatMap((side) => [-below, above].flatMap((lift) => [x + outX * side, y + lift, z + outZ * side])));
  return RAPIER.ColliderDesc.convexHull(Float32Array.from(corners));
}
