import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { createCampusBody } from "../physics/campusBody";
import type { BodyInput, BodyWorld, CampusBody, Spot } from "../physics/campusBody";
import { campusSolids } from "../physics/solids";
import type { Post } from "../physics/solids";
import { CAMPUS_SEED, createRandomStreams } from "../random";
import { crownsOf } from "../world/crowns";
import type { Crown } from "../world/crowns";
import { withFilledGround } from "../world/retainingWalls";
import { clearOfBridges } from "../world/treesBesideBridges";
import { outsideOwned, readDecks } from "../world/bridges";
import type { Deck } from "../world/bridges";
import { decksUnderfoot } from "../world/campusGround";
import { asDrawn } from "../world/streets/drape";
import { createHeightGrid } from "../world/heightGrid";
import type { HeightGrid } from "../world/heightGrid";
import type { MapSummary } from "../world/mapPackage";
import type { Ring } from "../world/rings";
import { placeSigns } from "../world/signs/placeSigns";

type Placed = Readonly<{ x: number; z: number; y?: number }>;
export type CampusWalk = Readonly<{ body: Readonly<{ place: (spot: Placed) => Spot; step: (input: BodyInput) => Spot; movement: CampusBody["movement"]; footing: CampusBody["footing"]; surfaceUnder: CampusBody["surfaceUnder"]; learn: CampusBody["learn"] }>; terrain: HeightGrid; decks: readonly Deck[]; posts: readonly Post[]; walls: readonly Ring[]; crowns: readonly Crown[] }>;

export async function openCampusWalk(map: MapSummary, { heights, crafted, topAt }: Readonly<{ heights: Int16Array; crafted: SchoolLandmarks; topAt?: NonNullable<BodyWorld["topAt"]> }>): Promise<CampusWalk> {
  const measured = createHeightGrid(map.areaMeters, heights);
  const terrain = asDrawn(measured);
  const summary = { ...map, lines: outsideOwned(map.lines, crafted.ownedAreas) };
  const ground = { terrain, crafted, decks: readDecks(summary, measured), signs: placeSigns(map) };
  const planted = clearOfBridges([...summary.trees, ...crafted.plants], [...ground.decks, ...crafted.decks], measured.heightAt);
  const crowns = crownsOf(planted, { terrain: withFilledGround(measured, summary.retainingWalls), streamOf: createRandomStreams(CAMPUS_SEED) });
  const solids = campusSolids(summary, { ...ground, plants: crafted.plants, lamps: crafted.lamps ?? [], crowns });
  const { place, step, movement, footing, surfaceBelow, surfaceUnder, learn } = await createCampusBody({ terrain, solids, waterLevel: map.waterLevel, ...(topAt === undefined ? {} : { topAt }) });
  return {
    terrain,
    crowns,
    posts: solids.filter((solid) => solid.kind === "post"),
    decks: decksUnderfoot(map, ground),
    walls: solids.flatMap((solid) => (solid.kind === "wall" ? [solid.ring] : [])),
    body: { learn, step, movement, footing, surfaceUnder, place: ({ x, z, y }) => place({ x, y: y ?? surfaceBelow({ x, y: Number.POSITIVE_INFINITY, z }), z }) },
  };
}
