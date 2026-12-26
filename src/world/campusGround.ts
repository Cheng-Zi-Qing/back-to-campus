import type { SchoolLandmarks } from "../app/schoolLandmarks";
import type { WalkWorld } from "../walk/walker";
import type { Deck } from "./bridges";
import { openGround } from "./buildings/passages";
import { blocksWalkers } from "./buildings/raised";
import type { HeightGrid } from "./heightGrid";
import type { MapSummary } from "./mapPackage";
import { quayDecks } from "./quays";
import { retainingWallDecks, retainingWallRings } from "./retainingWalls";
import { signRings } from "./signs/createSigns";
import type { Sign } from "./signs/placeSigns";
import { createWalkWorld, withWater } from "./surface";
import type { Obstacle } from "./surface";

export type CampusGround = Readonly<{ terrain: HeightGrid; decks: readonly Deck[]; crafted: Pick<SchoolLandmarks, "decks" | "walls" | "withOwnWalls" | "rails">; signs: readonly Sign[] }>;

export const decksUnderfoot = (summary: MapSummary, { decks, crafted }: CampusGround): Deck[] => [...decks, ...crafted.decks, ...quayDecks(summary.quays), ...retainingWallDecks(summary.retainingWalls)];

export const wallsAround = ({ buildings }: MapSummary, { crafted, signs }: CampusGround): Obstacle[] =>
  [...buildings.filter((building) => blocksWalkers(building) && !crafted.withOwnWalls.has(building.id)).flatMap(openGround), ...[...crafted.walls, ...signRings(signs)].map((ring) => ({ ring }))];

export function campusWalkWorld(summary: MapSummary, ground: CampusGround): WalkWorld {
  const walls = [...wallsAround(summary, ground), ...retainingWallRings(summary.retainingWalls).map((ring) => ({ ring }))];
  return withWater(createWalkWorld(ground.terrain, [...walls, ...(ground.crafted.rails ?? [])], decksUnderfoot(summary, ground)), summary.waterLevel);
}
