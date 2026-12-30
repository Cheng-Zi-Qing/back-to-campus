import { existsSync, readFileSync } from "node:fs";
import { withoutLoadingDocks } from "./loadingDocks.mjs";
import { BUILDING_DECK } from "./oneWayFaults.mjs";

const SAME_PLACE = 6;
const AT_THE_ENTRANCE = 4;
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < SAME_PLACE;

const EVERYWHERE = { west: -Infinity, east: Infinity, north: -Infinity, south: Infinity };

export function knownWays(schoolId) {
  const file = `schools/${schoolId}/golden/walkways.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).indoors : [];
}

export const entrancesOf = ({ buildings }) => buildings.flatMap(({ gates, doors }) => [...gates, ...doors]);

export const withoutSeenEdges = (faults, docks) => withoutLoadingDocks(faults, docks, ({ detail }) => detail?.startsWith(BUILDING_DECK));

export function openWays(seen, indoors, entrances = [], ground = EVERYWHERE) {
  const unproven = indoors.find(({ evidence }) => !evidence);
  if (unproven !== undefined) throw new Error(`the way at ${unproven.x},${unproven.z} in golden/walkways.json has no evidence`);
  return seen
    .filter(({ x, z }) => x > ground.west && x < ground.east && z > ground.north && z < ground.south)
    .filter((fault, index, all) => !all.slice(0, index).some((other) => other.kind === fault.kind && near(other, fault)))
    .filter(({ kind, x, z }) => kind !== "a wall across the walk" || !entrances.some(([doorX, doorZ]) => Math.hypot(doorX - x, doorZ - z) < AT_THE_ENTRANCE))
    .filter((fault) => !indoors.some((spot) => near(spot, fault)));
}
