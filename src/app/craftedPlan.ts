import { z } from "zod";
import type { PlanPoint } from "../architecture/parts";
import { fetchSteadily } from "../assets/fetchSteadily";
import type { Deck } from "../world/bridges";
import type { FloodBank } from "../world/floodlights";
import type { RailBlock } from "../world/railBlocks";
import type { Ring } from "../world/rings";
import type { LandmarkPlant, SchoolLandmarks } from "./schoolLandmarks";

export type CraftedPlan = Omit<SchoolLandmarks, "create" | "createFar" | "crowd" | "rest">;

const METERS_KEPT_SOLID = 80;

const hasPoints = (value: unknown): boolean => typeof value === "object" && value !== null && "points" in value && Array.isArray(value.points);
const ringSchema = z.array(z.tuple([z.number(), z.number()]));
const pointSchema = z.object({ x: z.number(), y: z.number(), z: z.number() });
const planSchema = z.object({
  decks: z.array(z.custom<Deck>(hasPoints)),
  walls: z.array(ringSchema),
  rails: z.array(z.object({ ring: ringSchema, level: z.number() })),
  plants: z.array(z.custom<LandmarkPlant>((value) => typeof value === "object" && value !== null)),
  lamps: z.array(z.object({ x: z.number(), z: z.number() })),
  ownedAreas: z.array(ringSchema),
  withOwnRoof: z.array(z.number()),
  withOwnWalls: z.array(z.number()),
  start: z.object({ x: z.number(), z: z.number(), heading: z.number(), pitch: z.number() }),
  floodlights: z.array(z.object({ from: pointSchema, toward: pointSchema, reach: z.number() })),
});

type Written = Readonly<{ decks: readonly Deck[]; walls: readonly Ring[]; rails: readonly RailBlock[]; plants: readonly LandmarkPlant[]; lamps: readonly PlanPoint[]; ownedAreas: readonly Ring[]; withOwnRoof: readonly number[]; withOwnWalls: readonly number[]; start: NonNullable<SchoolLandmarks["start"]>; floodlights: readonly FloodBank[] }>;

export function writeCraftedPlan({ decks, walls, rails = [], plants, lamps = [], ownedAreas, withOwnRoof, withOwnWalls, start, floodlights = [] }: SchoolLandmarks): string {
  if (start === undefined) throw new Error("craftedPlan.noStart: a school that loads its far buildings later has to say where a visit starts");
  const isNear = (ring: Ring): boolean => ring.some(([x, z]) => Math.hypot(x - start.x, z - start.z) < METERS_KEPT_SOLID);
  const written: Written = { decks, walls: walls.filter(isNear), rails: rails.filter(({ ring }) => isNear(ring)), plants, lamps, ownedAreas, withOwnRoof: [...withOwnRoof], withOwnWalls: [...withOwnWalls], start, floodlights };
  return JSON.stringify(written);
}

export function readCraftedPlan(written: unknown): CraftedPlan {
  const { withOwnRoof, withOwnWalls, ...rest } = planSchema.parse(written);
  return { ...rest, withOwnRoof: new Set(withOwnRoof), withOwnWalls: new Set(withOwnWalls) };
}

export async function fetchCraftedPlan(address: string): Promise<CraftedPlan> {
  const response = await fetchSteadily(address, { urgency: "high" });
  if (!response.ok) throw new Error(`craftedPlan.missing: ${address} failed with status ${response.status}`);
  return readCraftedPlan(await response.json());
}
