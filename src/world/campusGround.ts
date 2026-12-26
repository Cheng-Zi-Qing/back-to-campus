import type { SchoolLandmarks } from "../app/schoolLandmarks";
import type { WalkWorld } from "../walk/walker";
import type { Deck } from "./bridges";
import { blocksWalkers } from "./buildings/raised";
import type { HeightGrid } from "./heightGrid";
import type { MapSummary } from "./mapPackage";
import { quayDecks } from "./quays";
import { retainingWallDecks, retainingWallRings } from "./retainingWalls";
import type { Ring } from "./rings";
import { signRings } from "./signs/createSigns";
import type { Sign } from "./signs/placeSigns";
import { createWalkWorld, withWater } from "./surface";

export type CampusGround = Readonly<{ terrain: HeightGrid; decks: readonly Deck[]; crafted: Pick<SchoolLandmarks, "decks" | "walls" | "withOwnWalls" | "rails">; signs: readonly Sign[] }>;

export const decksUnderfoot = (summary: MapSummary, { decks, crafted }: CampusGround): Deck[] => [...decks, ...crafted.decks, ...quayDecks(summary.quays), ...retainingWallDecks(summary.retainingWalls)];

export const wallsAround = ({ buildings }: MapSummary, { crafted, signs }: CampusGround): Ring[] =>
  [...buildings.filter((building) => blocksWalkers(building) && !crafted.withOwnWalls.has(building.id)).map(({ ring }) => ring), ...crafted.walls, ...signRings(signs)];

export function campusWalkWorld(summary: MapSummary, ground: CampusGround): WalkWorld {
  const rings = [...wallsAround(summary, ground), ...retainingWallRings(summary.retainingWalls)];
  return withWater(createWalkWorld(ground.terrain, [...rings.map((ring) => ({ ring })), ...(ground.crafted.rails ?? [])], decksUnderfoot(summary, ground)), summary.waterLevel);
}
