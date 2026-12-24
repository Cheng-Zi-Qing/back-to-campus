import type { Object3D, Scene, WebGLRenderer } from "three";
import type { Deck } from "../world/bridges";
import type { HeightGrid } from "../world/heightGrid";
import type { Ring } from "../world/rings";
import type { WalkWorld } from "../walk/walker";
import { buried, deckFaults, swallowed } from "./placement";
import type { Fault } from "./placement";
import { crownsDrawn } from "./crowns";
import type { Crown } from "./crowns";
import { heightsFromAbove } from "./topView";
import type { Patch } from "./topView";

type Spot = Readonly<{ x: number; z: number }>;
type Campus = Readonly<{
  renderer: WebGLRenderer; scene: Scene; terrain: HeightGrid; world: WalkWorld; growAround: (spot: Spot, meters: number) => void;
  solids: ReadonlySet<Object3D>; decks: readonly Deck[]; walls: readonly Ring[]; trees: readonly Spot[]; lamps: readonly Spot[]; signs: readonly Spot[];
}>;
export type Inspector = Readonly<{ heights: (patch: Patch, cellsPerMeter: number) => number[]; faults: (patch: Patch) => Fault[]; crowns: () => Crown[] }>;

export function createInspector({ renderer, scene, terrain, world, growAround, solids, decks, walls, trees, lamps, signs }: Campus): Inspector {
  return {
    crowns: () => crownsDrawn(scene, terrain),
    heights: (patch, cellsPerMeter) => {
      const middle = { x: (patch.west + patch.east) / 2, z: (patch.north + patch.south) / 2 };
      growAround(middle, Math.hypot(patch.east - patch.west, patch.south - patch.north) / 2);
      scene.updateMatrixWorld();
      return heightsFromAbove(renderer, { scene, solids, patch, cellsPerMeter });
    },
    faults: ({ west, east, north, south }) => {
      const isWithin = ({ x, z }: Spot): boolean => x > west && x < east && z > north && z < south;
      const surfaces = { groundAt: terrain.heightAt, surfaceAt: world.surfaceAt, isBlocked: world.isBlocked };
      const standing = Object.entries({ tree: trees.filter(isWithin), lamp: lamps.filter(isWithin) });
      return [...deckFaults(decks, surfaces), ...standing.flatMap(([what, spots]) => [...swallowed(what, spots, walls), ...buried(what, spots, surfaces)]), ...buried("sign", signs, surfaces)].filter(isWithin);
    },
  };
}
