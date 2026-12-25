import type { SchoolLandmarks } from "../app/schoolLandmarks";
import { TRUNK_FOOT } from "../assets/trees/treeGeometry";
import { outsideOwned, readDecks } from "../world/bridges";
import type { Deck } from "../world/bridges";
import { campusWalkWorld, decksUnderfoot, wallsAround } from "../world/campusGround";
import { createHeightGrid } from "../world/heightGrid";
import type { HeightGrid } from "../world/heightGrid";
import type { MapSummary } from "../world/mapPackage";
import { retainingWallRings } from "../world/retainingWalls";
import type { Ring } from "../world/rings";
import { placeSigns } from "../world/signs/placeSigns";
import { stepWalker } from "./walker";
import type { WalkerPosition } from "./walker";

export type Post = Readonly<{ what: "tree" | "lamp"; x: number; z: number; radius: number }>;
type StepInput = Readonly<{ forward: number; right: number; heading: number; isRunning: boolean; isJumping: boolean; seconds: number }>;
export type Body = Readonly<{ place: (spot: Readonly<{ x: number; z: number; y?: number }>) => WalkerPosition; step: (input: StepInput) => WalkerPosition }>;
export type CampusWalk = Readonly<{ body: Body; terrain: HeightGrid; decks: readonly Deck[]; posts: readonly Post[]; walls: readonly Ring[] }>;

const LAMP_RADIUS = 0.15;
const THINNEST_TRUNK = 0.1;

export async function openCampusWalk(summary: MapSummary, { heights, crafted }: Readonly<{ heights: Int16Array; crafted: SchoolLandmarks }>): Promise<CampusWalk> {
  const terrain = createHeightGrid(summary.areaMeters, heights);
  const ground = { terrain, crafted, decks: readDecks({ ...summary, lines: outsideOwned(summary.lines, crafted.ownedAreas) }, terrain), signs: placeSigns(summary) };
  const world = campusWalkWorld(summary, ground);
  const posts: Post[] = [
    ...[...summary.trees, ...crafted.plants].map(({ x, z, crownRadius }) => ({ what: "tree" as const, x, z, radius: Math.max(THINNEST_TRUNK, crownRadius * TRUNK_FOOT) })),
    ...(crafted.lamps ?? []).map(({ x, z }) => ({ what: "lamp" as const, x, z, radius: LAMP_RADIUS })),
  ];
  let position: WalkerPosition = { x: 0, y: 0, z: 0 };
  return {
    terrain,
    posts,
    decks: decksUnderfoot(summary, ground),
    walls: [...wallsAround(summary, ground), ...retainingWallRings(summary.retainingWalls)],
    body: {
      place: ({ x, z, y }) => (position = { x, y: y ?? world.surfaceAt(x, z, Number.POSITIVE_INFINITY), z }),
      step: (input) => (position = stepWalker(position, input, world)),
    },
  };
}
