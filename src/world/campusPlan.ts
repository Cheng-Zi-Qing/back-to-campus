import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { CAMPUS_SEED, createRandomStreams } from "../random";
import { crownsOf } from "./crowns";
import type { Crown } from "./crowns";
import type { PlanPoint } from "../architecture/parts";
import type { WalkWorld } from "../walk/walker";
import { outsideOwned, readDecks } from "./bridges";
import type { Deck } from "./bridges";
import { createVolumes } from "./buildings/volumes";
import type { Volumes } from "./buildings/volumes";
import { campusWalkWorld } from "./campusGround";
import { asDrawn } from "./streets/drape";
import { createHeightGrid } from "./heightGrid";
import type { HeightGrid } from "./heightGrid";
import type { MapPackage, MapSummary } from "./mapPackage";
import { withFilledGround } from "./retainingWalls";
import { placeSigns } from "./signs/placeSigns";
import type { Sign } from "./signs/placeSigns";
import { clearOfBridges } from "./treesBesideBridges";

export type CampusPlan = Readonly<{
  summary: MapSummary; generated: MapSummary; terrain: HeightGrid; filled: HeightGrid; underfoot: HeightGrid; roofs: HeightGrid; decks: readonly Deck[]; signSpots: readonly Sign[];
  lampSpots: readonly PlanPoint[]; planted: readonly MapSummary["trees"][number][]; walkWorld: WalkWorld; volumes: Volumes; crowns: readonly Crown[];
}>;

export function planCampus({ summary, terrain: centimeters, roofs: roofCentimeters }: MapPackage, crafted: SchoolLandmarks): CampusPlan {
  const terrain = createHeightGrid(summary.areaMeters, centimeters);
  const underfoot = asDrawn(terrain);
  const roofs = createHeightGrid(summary.areaMeters, roofCentimeters);
  const generated = { ...summary, lines: outsideOwned(summary.lines, crafted.ownedAreas) };
  const decks = readDecks(generated, terrain);
  const signSpots = placeSigns(summary);
  const filled = withFilledGround(terrain, summary.retainingWalls);
  const planted = clearOfBridges([...summary.trees, ...crafted.plants], [...decks, ...crafted.decks], terrain.heightAt);
  return {
    summary, generated, terrain, roofs, decks, signSpots,
    filled,
    lampSpots: crafted.lamps ?? [],
    planted, crowns: crownsOf(planted, { terrain: filled, streamOf: createRandomStreams(CAMPUS_SEED) }),
    underfoot, walkWorld: campusWalkWorld(summary, { terrain: underfoot, decks, crafted, signs: signSpots }),
    volumes: createVolumes(summary.buildings, { ...crafted, roofAt: roofs.heightAt, groundAt: terrain.heightAt }),
  };
}
