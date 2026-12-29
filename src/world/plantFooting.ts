import { heightOnDeck } from "./bridges";
import type { Deck } from "./bridges";
import { createCellIndex } from "./cellIndex";
import type { HeightGrid } from "./heightGrid";

type Ground = Pick<HeightGrid, "heightAt">;
type Bed = Readonly<{ floor: Deck; west: number; east: number; north: number; south: number }>;
const DEEPEST_SOIL = 1.2;

export const isSoilOver = (ground: number, floor: number): boolean => floor < ground + DEEPEST_SOIL;

export function plantFooting<Kind extends Ground>(terrain: Kind, decks: readonly Deck[]): Kind {
  const bedsNear = createCellIndex(decks.filter(({ isFloor }) => isFloor === true).map(boundsOf), (bed) => bed);
  return {
    ...terrain,
    heightAt: (x: number, z: number): number => {
      const ground = terrain.heightAt(x, z);
      return bedsNear(x, z).reduce((foot, { floor, west, east, north, south }) => {
        if (x < west || x > east || z < north || z > south) return foot;
        const soil = heightOnDeck(floor, x, z);
        return soil !== null && isSoilOver(ground, soil) ? Math.max(foot, soil) : foot;
      }, ground);
    },
  };
}

function boundsOf(floor: Deck): Bed {
  const [xs, zs, half] = [floor.points.map(({ x }) => x), floor.points.map(({ z }) => z), floor.width / 2];
  return { floor, west: Math.min(...xs) - half, east: Math.max(...xs) + half, north: Math.min(...zs) - half, south: Math.max(...zs) + half };
}
