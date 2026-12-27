import { Vector3 } from "three";
import { TREE_RECIPES } from "../assets/trees/recipes";
import type { RandomStreams } from "../random";
import type { HeightGrid } from "./heightGrid";
import type { MapSummary } from "./mapPackage";
import { plantTree } from "./trees";

type Corner = readonly [x: number, y: number, z: number];
export type Crown = Readonly<{ kind: "crown"; x: number; z: number; radius: number; corners: () => readonly Corner[] }>;

const AROUND = 10;
const WIDEST = 1.2;

export const crownsOf = (trees: readonly MapSummary["trees"][number][], { terrain, streamOf }: Readonly<{ terrain: HeightGrid; streamOf: RandomStreams }>): Crown[] =>
  trees.map((tree) => ({
    kind: "crown", x: tree.x, z: tree.z, radius: tree.crownRadius * WIDEST,
    corners: () => {
      const { species, matrix } = plantTree(tree, terrain, streamOf);
      return TREE_RECIPES[species].profile.flatMap(([rise, spread]) => Array.from({ length: AROUND }, (_, step): Corner => {
        const angle = (step / AROUND) * Math.PI * 2;
        const { x, y, z } = new Vector3(Math.cos(angle) * spread, rise, Math.sin(angle) * spread).applyMatrix4(matrix);
        return [x, y, z];
      }));
    },
  }));
