import type { Shirt } from "../architecture/shirts";
import type { PlanPoint } from "../architecture/parts";
import { importSteadily } from "../assets/importSteadily";
import type { RandomStreams } from "../random";
import type { Deck } from "../world/bridges";
import type { Piece } from "../world/growth";
import type { FloodBank } from "../world/floodlights";
import type { HeightGrid } from "../world/heightGrid";
import type { Building, MapSummary } from "../world/mapPackage";
import type { RailBlock } from "../world/railBlocks";
import type { Ring } from "../world/rings";
import { fetchCraftedPlan } from "./craftedPlan";
import type { CraftedPlan } from "./craftedPlan";

export type LandmarkPlant = MapSummary["trees"][number];
export type StartPose = Readonly<{ x: number; z: number; heading: number; pitch: number }>;
type Raise = (buildings: readonly Building[], terrain: HeightGrid, streamOf: RandomStreams) => Promise<readonly Piece[]>;
export type SchoolLandmarks = Readonly<{
  create: Raise;
  createFar?: Raise;
  rest?: () => Promise<SchoolLandmarks>;
  decks: readonly Deck[];
  walls: readonly Ring[];
  rails?: readonly RailBlock[];
  plants: readonly LandmarkPlant[];
  lamps?: readonly PlanPoint[];
  ownedAreas: readonly Ring[];
  withOwnRoof: ReadonlySet<number>;
  withOwnWalls: ReadonlySet<number>;
  start?: StartPose;
  floodlights?: readonly FloodBank[];
  crowd?: () => readonly Shirt[];
}>;
export type NearStart = Pick<SchoolLandmarks, "create" | "crowd">;
type LandmarkModules = Readonly<Record<string, () => Promise<SchoolLandmarks>>>;
type FirstParts = Readonly<{ near: Readonly<Record<string, () => Promise<NearStart>>>; whole: LandmarkModules; plan: ((schoolId: string) => Promise<CraftedPlan>) | undefined }>;

export const NO_LANDMARKS: SchoolLandmarks = { create: async () => [], decks: [], walls: [], plants: [], ownedAreas: [], withOwnRoof: new Set(), withOwnWalls: new Set() };

const DEFAULT_SCHOOL_ID = "ui";
const SCHOOL_ID_SHAPE = /^[a-z][a-z0-9-]*$/;
const modules = import.meta.glob<SchoolLandmarks>("../../schools/*/landmarks/index.ts", { import: "landmarks" });
const PLAN_VERSION = import.meta.env["VITE_CRAFTED_VERSION"] as string | undefined;
const firstParts: FirstParts = {
  near: import.meta.glob<NearStart>("../../schools/*/landmarks/nearStart.ts", { import: "nearStart" }),
  whole: modules,
  plan: PLAN_VERSION === undefined ? undefined : (schoolId) => fetchCraftedPlan(`/schools/${schoolId}/crafted.json?v=${PLAN_VERSION}`),
};

export function schoolIdFrom(search: string): string {
  const wanted = new URLSearchParams(search).get("school") ?? DEFAULT_SCHOOL_ID;
  if (!SCHOOL_ID_SHAPE.test(wanted)) throw new Error(`"${wanted}" is not a school id`);
  return wanted;
}

export async function loadLandmarks(schoolId: string, known: LandmarkModules = modules): Promise<SchoolLandmarks> {
  const load = known[`../../schools/${schoolId}/landmarks/index.ts`];
  return load === undefined ? NO_LANDMARKS : load();
}

export async function loadFirstLandmarks(schoolId: string, { isAtStart }: Readonly<{ isAtStart: boolean }>, { near, whole, plan }: FirstParts = firstParts): Promise<SchoolLandmarks> {
  const loadNear = near[`../../schools/${schoolId}/landmarks/nearStart.ts`];
  const loadWhole = (): Promise<SchoolLandmarks> => importSteadily(() => loadLandmarks(schoolId, whole));
  if (!isAtStart || plan === undefined || loadNear === undefined) return loadWhole();
  const [planned, nearStart] = await Promise.all([plan(schoolId), importSteadily(loadNear)]);
  return { ...planned, ...nearStart, rest: loadWhole };
}
