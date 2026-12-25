import type { Object3D } from "three";
import type { Random, RandomStreams } from "../random";
import type { Deck } from "../world/bridges";
import type { Piece } from "../world/growth";
import type { HeightGrid } from "../world/heightGrid";
import type { Language } from "./language";
import type { Building, MapSummary } from "../world/mapPackage";
import type { Ring } from "../world/rings";

export type LandmarkPlant = MapSummary["trees"][number];
export type StartPose = Readonly<{ x: number; z: number; heading: number; pitch: number }>;
export type SchoolOpening = Readonly<{ caption: Readonly<Record<Language, string>>; dress: (random: Random) => readonly Object3D[] }>;
export type SchoolLandmarks = Readonly<{
  create: (buildings: readonly Building[], terrain: HeightGrid, streamOf: RandomStreams) => Promise<readonly Piece[]>;
  decks: readonly Deck[];
  walls: readonly Ring[];
  plants: readonly LandmarkPlant[];
  ownedAreas: readonly Ring[];
  withOwnRoof: ReadonlySet<number>;
  withOwnWalls: ReadonlySet<number>;
  start?: StartPose;
  opening?: SchoolOpening;
}>;
type LandmarkModules = Readonly<Record<string, () => Promise<SchoolLandmarks>>>;

export const NO_LANDMARKS: SchoolLandmarks = { create: async () => [], decks: [], walls: [], plants: [], ownedAreas: [], withOwnRoof: new Set(), withOwnWalls: new Set() };

const DEFAULT_SCHOOL_ID = "ui";
const SCHOOL_ID_SHAPE = /^[a-z][a-z0-9-]*$/;
const modules = import.meta.glob<SchoolLandmarks>("../../schools/*/landmarks/index.ts", { import: "landmarks" });

export function schoolIdFrom(search: string): string {
  const wanted = new URLSearchParams(search).get("school") ?? DEFAULT_SCHOOL_ID;
  if (!SCHOOL_ID_SHAPE.test(wanted)) throw new Error(`"${wanted}" is not a school id`);
  return wanted;
}

export async function loadLandmarks(schoolId: string, known: LandmarkModules = modules): Promise<SchoolLandmarks> {
  const load = known[`../../schools/${schoolId}/landmarks/index.ts`];
  return load === undefined ? NO_LANDMARKS : load();
}
