import type { WalkWorld } from "../walk/walker";
import type { Deck } from "./bridges";
import { createCellIndex } from "./cellIndex";
import { deckSurface, reachOfDeck } from "./deckSurface";
import type { HeightGrid } from "./heightGrid";
import { isInsideRing } from "./rings";
import type { Ring } from "./rings";
import { distanceToRing } from "./segments";

const BODY_RADIUS = 0.45;
const STEP_UP_METERS = 1.4;
const RAIL_BODY = 0.25;
const WELL_ABOVE = 2.5;
const RAIL_REACH = { below: 0.7, above: 1.2 } as const;

export type Obstacle = Readonly<{ ring: Ring; level?: number; top?: number; open?: readonly Ring[] }>;

export function createWalkWorld(terrain: HeightGrid, obstacles: readonly Obstacle[], decks: readonly Deck[]): WalkWorld {
  const bounded = obstacles.map(({ ring, level, top, open = [] }) => ({
    ring,
    level,
    top,
    open,
    west: Math.min(...ring.map(([x]) => x)) - BODY_RADIUS,
    east: Math.max(...ring.map(([x]) => x)) + BODY_RADIUS,
    north: Math.min(...ring.map(([, z]) => z)) - BODY_RADIUS,
    south: Math.max(...ring.map(([, z]) => z)) + BODY_RADIUS,
  }));
  const obstaclesNear = createCellIndex(bounded, (obstacle) => obstacle);
  const surfacesNear = createCellIndex(decks.map((deck) => ({ heightAt: deckSurface(deck), reach: reachOfDeck(deck) })), ({ reach }) => reach);
  const around = [[BODY_RADIUS, 0], [-BODY_RADIUS, 0], [0, BODY_RADIUS], [0, -BODY_RADIUS]] as const;
  return {
    isBlocked: (x, z, fromY) => {
      const near = obstaclesNear(x, z).filter(({ west, east, north, south, top }) => !isWellAbove(fromY, top) && x > west && x < east && z > north && z < south);
      return near.some(({ ring, level, open }) => (level === undefined ? around.some(([dx, dz]) => isInsideRing(ring, x + dx, z + dz) && !open.some((way) => isInsideRing(way, x + dx, z + dz))) : isAtRail(fromY, level) && distanceToRing(ring, [x, z]) < RAIL_BODY));
    },
    surfaceAt: (x, z, fromY) => {
      const ground = terrain.heightAt(x, z);
      const reachable = surfacesNear(x, z).map(({ heightAt }) => heightAt(x, z)).filter((y) => y !== null && y > ground && y < fromY + STEP_UP_METERS);
      return Math.max(ground, ...reachable.map((y) => y ?? ground));
    },
  };
}

const isWellAbove = (fromY: number, top: number | undefined): boolean => top !== undefined && Number.isFinite(fromY) && fromY > top + WELL_ABOVE;

const isAtRail = (fromY: number, level: number): boolean => fromY > level - RAIL_REACH.below && fromY < level + RAIL_REACH.above;

export const withWater = (world: WalkWorld, waterLevel: number): WalkWorld => ({
  isBlocked: (x, z, fromY) => world.isBlocked(x, z, fromY) || world.surfaceAt(x, z, fromY) < waterLevel,
  surfaceAt: (x, z, fromY) => Math.max(waterLevel, world.surfaceAt(x, z, fromY)),
});
