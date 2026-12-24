import type { PlanPoint } from "../../architecture/parts";
import { LAMP_UV } from "../../architecture/windowRooms";
import type { Building } from "../mapPackage";
import { isInsideRing } from "../rings";
import type { Ring } from "../rings";
import { shaded, tintOf, wallFrame, writeBox } from "./meshWriter";
import type { Tint, Writers } from "./meshWriter";

export const SKYWALK_STOREY = 4.2;
export const CANOPY_EDGE = 0.25;
const OPEN_BELOW: readonly Building["type"][] = ["skywalk", "canopy", "shelter"];
const PILLAR_BELOW = 2;
const PILLARS = {
  skywalk: { half: 0.35, surface: "concrete", tint: shaded(tintOf("#a59d8f"), 0.95) },
  canopy: { half: 0.18, surface: "paint", tint: tintOf("#c3c6c4") },
} as const;
const LAMP = { spacing: 4, half: 0.3, below: 0.02, fromEdge: 0.8 } as const;
const LAMP_TINT: Tint = tintOf("#d8d6cc");

type Raised = Pick<Building, "type" | "ring" | "pillars" | "ground" | "eaves">;

export const isRaised = ({ type }: Pick<Building, "type">): boolean => type === "skywalk" || type === "canopy";
export const blocksWalkers = ({ type }: Pick<Building, "type">): boolean => !OPEN_BELOW.includes(type);
export const raisedFloor = ({ type, eaves }: Pick<Building, "type" | "eaves">): number => eaves - (type === "canopy" ? CANOPY_EDGE : SKYWALK_STOREY);

export function writeBelow(writers: Writers, building: Raised): void {
  writePillars(writers, building);
  if (building.type === "canopy") writeLamps(writers, building);
}

function writePillars(writers: Writers, building: Raised): void {
  const { half, surface, tint } = building.type === "canopy" ? PILLARS.canopy : PILLARS.skywalk;
  for (const [x, z] of building.pillars ?? []) {
    const frame = wallFrame({ x: x + half, z }, { x: x - half, z });
    writeBox(writers[surface], frame, { left: 0, right: 2 * half, bottom: building.ground - PILLAR_BELOW, top: raisedFloor(building), back: -half, front: half }, tint);
  }
}

export function lampSpots(ring: Ring): PlanPoint[] {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  const [west, north] = [Math.min(...xs), Math.min(...zs)];
  const [columns, rows] = [xs, zs].map((values) => Math.max(1, Math.round((Math.max(...values) - Math.min(...values)) / LAMP.spacing))) as [number, number];
  const [across, down] = [(Math.max(...xs) - west) / columns, (Math.max(...zs) - north) / rows];
  const isUnder = ({ x, z }: PlanPoint): boolean => [[1, 1], [-1, 1], [1, -1], [-1, -1]].every(([dx = 0, dz = 0]) => isInsideRing(ring, x + dx * LAMP.fromEdge, z + dz * LAMP.fromEdge));
  return Array.from({ length: columns * rows }, (_, index) => ({ x: west + ((index % columns) + 0.5) * across, z: north + (Math.floor(index / columns) + 0.5) * down })).filter(isUnder);
}

function writeLamps(writers: Writers, building: Raised): void {
  const y = raisedFloor(building) - LAMP.below;
  for (const { x, z } of lampSpots(building.ring)) {
    const [west, east, north, south] = [x - LAMP.half, x + LAMP.half, z - LAMP.half, z + LAMP.half];
    writers.glass.quad([[west, y, north], [east, y, north], [east, y, south], [west, y, south]], LAMP_TINT, LAMP_UV);
  }
}
