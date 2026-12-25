import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { createCampusBody } from "../physics/campusBody";
import type { BodyInput, Spot } from "../physics/campusBody";
import { campusSolids } from "../physics/solids";
import type { Post } from "../physics/solids";
import { outsideOwned, readDecks } from "../world/bridges";
import type { Deck } from "../world/bridges";
import { decksUnderfoot } from "../world/campusGround";
import { createHeightGrid } from "../world/heightGrid";
import type { HeightGrid } from "../world/heightGrid";
import type { MapSummary } from "../world/mapPackage";
import type { Ring } from "../world/rings";
import { placeSigns } from "../world/signs/placeSigns";

type Placed = Readonly<{ x: number; z: number; y?: number }>;
export type CampusWalk = Readonly<{ body: Readonly<{ place: (spot: Placed) => Spot; step: (input: BodyInput) => Spot }>; terrain: HeightGrid; decks: readonly Deck[]; posts: readonly Post[]; walls: readonly Ring[] }>;

export async function openCampusWalk(map: MapSummary, { heights, crafted }: Readonly<{ heights: Int16Array; crafted: SchoolLandmarks }>): Promise<CampusWalk> {
  const terrain = createHeightGrid(map.areaMeters, heights);
  const summary = { ...map, lines: outsideOwned(map.lines, crafted.ownedAreas) };
  const ground = { terrain, crafted, decks: readDecks(summary, terrain), signs: placeSigns(map) };
  const solids = campusSolids(summary, { ...ground, plants: crafted.plants, lamps: crafted.lamps ?? [] });
  const { place, step, surfaceBelow } = await createCampusBody({ terrain, solids, waterLevel: map.waterLevel });
  return {
    terrain,
    posts: solids.filter((solid) => solid.kind === "post"),
    decks: decksUnderfoot(map, ground),
    walls: solids.flatMap((solid) => (solid.kind === "wall" ? [solid.ring] : [])),
    body: { step, place: ({ x, z, y }) => place({ x, y: y ?? surfaceBelow({ x, y: Number.POSITIVE_INFINITY, z }), z }) },
  };
}
