import type { WalkWorld } from "../walk/walker";
import type { Deck } from "./bridges";
import type { HeightGrid } from "./heightGrid";
import { isInsideRing } from "./rings";
import type { Ring } from "./rings";
import { nearestOnSegment } from "./segments";

const BODY_RADIUS = 0.45;
const STEP_UP_METERS = 1.4;

export function createWalkWorld(terrain: HeightGrid, buildings: readonly Readonly<{ ring: Ring }>[], decks: readonly Deck[]): WalkWorld {
  const bounded = buildings.map(({ ring }) => ({
    ring,
    west: Math.min(...ring.map(([x]) => x)) - BODY_RADIUS,
    east: Math.max(...ring.map(([x]) => x)) + BODY_RADIUS,
    north: Math.min(...ring.map(([, z]) => z)) - BODY_RADIUS,
    south: Math.max(...ring.map(([, z]) => z)) + BODY_RADIUS,
  }));
  const around = [[BODY_RADIUS, 0], [-BODY_RADIUS, 0], [0, BODY_RADIUS], [0, -BODY_RADIUS]] as const;
  return {
    isBlocked: (x, z) =>
      bounded.some(({ ring, west, east, north, south }) => x > west && x < east && z > north && z < south && around.some(([dx, dz]) => isInsideRing(ring, x + dx, z + dz))),
    surfaceAt: (x, z, fromY) => {
      const ground = terrain.heightAt(x, z);
      const reachable = decks.map((deck) => deckHeight(deck, x, z)).filter((y) => y !== null && y > ground && y < fromY + STEP_UP_METERS);
      return Math.max(ground, ...reachable.map((y) => y ?? ground));
    },
  };
}

export const withWater = (world: WalkWorld, waterLevel: number): WalkWorld => ({
  isBlocked: (x, z, fromY) => world.isBlocked(x, z, fromY) || world.surfaceAt(x, z, fromY) < waterLevel,
  surfaceAt: (x, z, fromY) => Math.max(waterLevel, world.surfaceAt(x, z, fromY)),
});

function deckHeight({ points, width }: Deck, x: number, z: number): number | null {
  const underfoot = points.slice(1).flatMap((to, index) => {
    const from = points[index];
    if (from === undefined) return [];
    const { share, distance } = nearestOnSegment([from.x, from.z], [to.x, to.z], [x, z]);
    return distance < width / 2 ? [{ y: from.y + (to.y - from.y) * share, distance }] : [];
  });
  return underfoot.reduce<(typeof underfoot)[number] | null>((nearest, spot) => (nearest === null || spot.distance < nearest.distance ? spot : nearest), null)?.y ?? null;
}
