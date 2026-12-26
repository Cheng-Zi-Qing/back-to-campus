import type { Object3D } from "three";
import type { Piece } from "./growth";

export const PARTS = ["terrain", "grass", "trees", "plain buildings", "crafted buildings", "roofs", "streets", "water", "small things"] as const;
export type Part = (typeof PARTS)[number];

export function belongsTo<Thing extends Object3D>(part: Part, thing: Thing): Thing {
  thing.userData["part"] = part;
  return thing;
}

export const piecesOf = (part: Part, pieces: readonly Piece[]): readonly Piece[] =>
  pieces.map((piece) => ({ ...piece, build: () => piece.build().map((built) => belongsTo(part, built)) }));

export const partOf = ({ userData }: Object3D): Part | undefined => PARTS.find((part) => part === userData["part"]);
