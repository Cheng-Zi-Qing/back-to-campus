import type { Probe } from "../architecture/openingProbe";
import { InvariantError, requirePresent } from "../invariant";
import { heightOnDeck } from "./bridges";
import type { Deck } from "./bridges";
import type { LinkLine, LinkSpot } from "./links";
import { isInsideRing, reachOf, touches } from "./rings";
import type { Ring } from "./rings";
import { nearestOnSegment } from "./segments";

export type WallPoint = LinkSpot & Readonly<{ inward: readonly [number, number] }>;
export type OpenPart = Readonly<{ side: string; part: string; state: string; missing: string }>;

const AT_WALL = 1.5;
const GOES_ON = 0.6;
const NARROWEST_LANE = 2.4;
const LOWEST_CAR = 1.85;
const SHALLOWEST_ROOM = 2.5;
const WAY_IN = 0.6;
const PEEK = 0.05;
const WALKED: ReadonlySet<string> = new Set(["footway", "path", "steps", "pedestrian"]);
const DOOR_MATERIAL = /door|glass|window|curtain/i;
const DONE = "done";

export function inwardAt(ring: Ring, { x, z }: LinkSpot): WallPoint {
  const feet = ring.map(([toX, toZ], index) => {
    const [fromX, fromZ] = ring.at(index - 1) ?? [toX, toZ];
    const [alongX, alongZ] = [toX - fromX, toZ - fromZ];
    const length = Math.hypot(alongX, alongZ) || 1;
    const { distance, ...foot } = nearestOnSegment([fromX, fromZ], [toX, toZ], [x, z]);
    return { foot, middle: { x: fromX + alongX / 2, z: fromZ + alongZ / 2 }, normal: [alongZ / length, -alongX / length] as const, distance };
  });
  const { foot, middle, normal: [outX, outZ] } = requirePresent(feet.sort((a, b) => a.distance - b.distance)[0], "nearest wall");
  const sign = isInsideRing(ring, middle.x + outX * PEEK, middle.z + outZ * PEEK) ? 1 : -1;
  return { ...foot, inward: [outX * sign + 0, outZ * sign + 0] };
}

const endsAtWall = (lines: readonly LinkLine[], ring: Ring, isWanted: (line: LinkLine) => boolean): LinkSpot[] => {
  const around = reachOf(ring, AT_WALL);
  return lines.filter((line) => !line.bridge && !line.tunnel && isWanted(line)).flatMap((line) => [line.points[0], line.points.at(-1)].flatMap((vertex) => {
    if (vertex === undefined) return [];
    const [x, z] = vertex;
    if (!touches(around, reachOf([vertex]))) return [];
    const wall = inwardAt(ring, { x, z });
    if (Math.hypot(wall.x - x, wall.z - z) > AT_WALL) return [];
    const goesOn = lines.some((other) => other !== line && other.points.some(([otherX, otherZ]) => Math.hypot(otherX - x, otherZ - z) < GOES_ON));
    return goesOn ? [] : [{ x, z }];
  }));
};

export const lanesIntoWall = (lines: readonly LinkLine[], ring: Ring): LinkSpot[] => endsAtWall(lines, ring, ({ kind }) => kind === "service");
export const leadsIndoors = (lines: readonly LinkLine[], { x, z }: LinkSpot): boolean =>
  lines.some((line) => (line.bridge || line.tunnel) && [line.points[0], line.points.at(-1)].some((end) => end !== undefined && Math.hypot(end[0] - x, end[1] - z) < GOES_ON));
export const walksIntoWall = (lines: readonly LinkLine[], ring: Ring): LinkSpot[] => endsAtWall(lines, ring, ({ kind }) => WALKED.has(kind));

export function vehicleFault({ depth, width, headroom, material, dock = 0 }: Probe): string | null {
  if (![depth, width, headroom].some(Number.isFinite)) return "nothing built within reach";
  if (depth < SHALLOWEST_ROOM && DOOR_MATERIAL.test(material ?? "")) return null;
  if (depth < SHALLOWEST_ROOM && dock >= SHALLOWEST_ROOM) return null;
  if (depth < SHALLOWEST_ROOM) return `flat: ${material} ${depth.toFixed(1)} m behind the wall line, no garage door`;
  if (width < NARROWEST_LANE) return `too narrow for a car: ${width.toFixed(1)} m`;
  if (headroom < LOWEST_CAR) return `too low for a car: ${headroom.toFixed(1)} m`;
  return null;
}

export const laneFault = (probes: readonly Probe[]): string | null => {
  const faults = probes.map(vehicleFault);
  return faults.includes(null) ? null : (faults[0] ?? null);
};

export function floorsAt(decks: readonly Deck[], { x, z, ground }: LinkSpot & Readonly<{ ground: number }>): number[] {
  return [ground, ...decks.flatMap((deck) => heightOnDeck(deck, x, z) ?? [])];
}

export function doorFault(probes: readonly Probe[]): string | null {
  if (probes.some(({ depth, headroom, material }) => DOOR_MATERIAL.test(material ?? "") || (depth > WAY_IN && Number.isFinite(headroom)))) return null;
  return `no door: ${[...new Set(probes.map(({ material }) => material ?? "nothing built"))].join(", ")}`;
}

export type UnseenDoor = Readonly<{ x: number; z: number; reason: string }>;
const SAME_SPOT = 1.5;

export function excuseFor(unseen: readonly UnseenDoor[], spot: Readonly<{ x: number; z: number }>): string | null {
  const excuse = unseen.find(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < SAME_SPOT);
  if (excuse === undefined) return null;
  if (excuse.reason.trim() === "") throw new InvariantError(`the unseen door at ${excuse.x},${excuse.z} has no reason`);
  return excuse.reason;
}

export const CHECKLIST = { sides: ["East side", "South side", "West side", "North side"], states: ["done", "simplified", "guessed", "missing"], fewestParts: 10 } as const;

const partRows = (checklist: string): readonly (readonly string[])[] =>
  checklist.split("\n").filter((line) => line.startsWith("|") && !line.startsWith("|--") && !line.startsWith("| Part")).map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));

export function checklistFaults(checklist: string): readonly string[] {
  const { sides, states, fewestParts } = CHECKLIST;
  const headings = checklist.split("\n").filter((line) => line.startsWith("## ")).join();
  const rows = partRows(checklist);
  return [
    ...sides.filter((side) => !headings.includes(side)).map((side) => `no heading for the ${side}`),
    ...(rows.length < fewestParts ? [`${rows.length} parts listed, at least ${fewestParts} are needed`] : []),
    ...rows.flatMap(([part = "", evidence = "", state = ""]) => [
      ...(evidence === "" ? [`${part}: no evidence`] : []),
      ...(states.some((known) => known === state) ? [] : [`${part}: state "${state}" is not one of ${states.join(", ")}`]),
    ]),
  ];
}

export function openStates(checklist: string): OpenPart[] {
  return checklist.split("\n").reduce<Readonly<{ side: string; parts: OpenPart[] }>>(({ side, parts }, row) => {
    if (row.startsWith("## ")) return { side: row.slice(3).trim(), parts };
    if (!row.startsWith("|") || row.startsWith("|--") || row.startsWith("| Part")) return { side, parts };
    const [part = "", , state = "", missing = ""] = row.split("|").slice(1, -1).map((cell) => cell.trim());
    return { side, parts: state === DONE ? parts : [...parts, { side, part, state, missing }] };
  }, { side: "", parts: [] }).parts;
}

const OPENING = /\b(?:door|window|arch(?:es|ed|way)?\b|entrance|gate|passage|porch|portico)/i;
export const unfinishedParts = (parts: readonly OpenPart[]): OpenPart[] => parts.filter(({ part, state }) => state === "missing" || OPENING.test(part));
