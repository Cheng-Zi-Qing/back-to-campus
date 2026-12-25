import { requirePresent } from "../../invariant";
import type { Ring } from "../rings";
import { clearRuns, junctionsOf, shifted } from "./planMarkings";
import type { StreetLine } from "./planMarkings";
import { stationsAlong } from "./ribbon";

export type Joint = Readonly<{ points: Ring; width: number; isSealed: boolean }>;
export type PavedLine = StreetLine & Readonly<{ surface?: string | null | undefined }>;

const POURED = /^concrete/;
const JOINTED_KINDS: ReadonlySet<string> = new Set(["primary", "secondary", "tertiary", "primary_link", "secondary_link", "tertiary_link", "residential", "unclassified", "service"]);
const SLAB = { across: 3.7, along: 5 } as const;
const GUTTER = 0.45;
const SAWN = 0.018;
const SEALED = 0.05;
const SEALED_SHARE = 0.4;
const INSIDE_JUNCTION = 2.4;

export function planJoints(lines: readonly PavedLine[]): Joint[] {
  const roads = lines.filter(({ kind, bridge, tunnel }) => JOINTED_KINDS.has(kind) && !bridge && !tunnel);
  const keepClear = junctionsOf(roads).map(({ clearance, ...spot }) => ({ ...spot, clearance: clearance - INSIDE_JUNCTION }));
  return roads.filter(({ surface }) => POURED.test(surface ?? "")).flatMap((road) => clearRuns(road.points, keepClear).flatMap((run) => [...lengthwise(run, road.width), ...crosswise(run, road.width)]));
}

function lengthwise(run: Ring, width: number): Joint[] {
  const slabs = Math.max(1, Math.round(width / SLAB.across));
  return Array.from({ length: slabs - 1 }, (_, index) => ({ points: shifted(run, ((index + 1) * width) / slabs - width / 2), width: SAWN, isSealed: false }));
}

function crosswise(run: Ring, width: number): Joint[] {
  const half = width / 2 - GUTTER;
  const stations = stationsAlong(run);
  let reached = 0;
  const stationAt = (along: number): (typeof stations)[number] => {
    while (reached < stations.length - 1 && requirePresent(stations[reached], "joint station").along < along) reached += 1;
    return requirePresent(stations[reached], "joint station");
  };
  const wanted = Math.floor(requirePresent(stations.at(-1), "road end").along / SLAB.along);
  return Array.from({ length: wanted }, (_, index) => stationAt((index + 0.5) * SLAB.along)).map(({ x, z, sideX, sideZ }): Joint => {
    const isSealed = chanceAt(x, z) < SEALED_SHARE;
    return { points: [[x - sideX * half, z - sideZ * half], [x + sideX * half, z + sideZ * half]], width: isSealed ? SEALED : SAWN, isSealed };
  });
}

function chanceAt(x: number, z: number): number {
  const mixed = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return mixed - Math.floor(mixed);
}
