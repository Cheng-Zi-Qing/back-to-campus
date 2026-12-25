import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addStairFlight, flightDeck } from "../../../src/architecture/stairFlight";
import type { StairFlight } from "../../../src/architecture/stairFlight";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

const WALL: FacadeMaterial = "boardConcrete";
const TREAD: FacadeMaterial = "zincPanel";
const RAIL: FacadeMaterial = "lightMetal";
const FOOT = -13.2;
const LEVEL = { top: -3.05, first: -5.15, middle: -7.4, second: -9.4, passage: -11.6, dock: -12.6 } as const;
const [AT_WALL, HEAD, TOE, SOUTH_EDGE] = [262, 263.6, 267.6, 269] as const;
const FLIGHT_X = { first: [-526.9, -525.15], second: [-524.95, -523.3], third: [-518.05, -516.35], fourth: [-516.15, -514.45] } as const;

export const HILLCREST_STEPS: Ring = [[-527.6, 262], [-510.8, 262], [-510.8, 269.6], [-527.6, 269.6]];

const FLIGHTS: readonly StairFlight[] = [
  { plot: { x: FLIGHT_X.first, z: [HEAD, TOE] }, down: "south", from: LEVEL.top, to: LEVEL.first, foot: FOOT },
  { plot: { x: FLIGHT_X.second, z: [HEAD, TOE] }, down: "north", from: LEVEL.first, to: LEVEL.middle, foot: FOOT },
  { plot: { x: FLIGHT_X.third, z: [HEAD, TOE] }, down: "south", from: LEVEL.middle, to: LEVEL.second, foot: FOOT },
  { plot: { x: FLIGHT_X.fourth, z: [HEAD, TOE] }, down: "north", from: LEVEL.second, to: LEVEL.passage, foot: FOOT },
  { plot: { x: [-512.9, -510.9], z: [AT_WALL, HEAD] }, down: "east", from: LEVEL.passage, to: LEVEL.dock, foot: FOOT },
];

type Landing = Readonly<{ plot: Plot; floor: number; rails: readonly Readonly<{ side: Side; from?: number; to?: number }>[] }>;
const LANDINGS: readonly Landing[] = [
  { plot: { x: [-533.3, -525.05], z: [AT_WALL, HEAD] }, floor: LEVEL.top, rails: [{ side: "east" }, { side: "south", to: 6.4 }] },
  { plot: { x: [FLIGHT_X.first[0], FLIGHT_X.second[1]], z: [TOE, SOUTH_EDGE] }, floor: LEVEL.first, rails: [{ side: "east" }] },
  { plot: { x: [-525.05, -516.35], z: [AT_WALL, HEAD] }, floor: LEVEL.middle, rails: [{ side: "east" }, { side: "south", from: 1.75, to: 7 }] },
  { plot: { x: [FLIGHT_X.third[0], FLIGHT_X.fourth[1]], z: [TOE, SOUTH_EDGE] }, floor: LEVEL.second, rails: [{ side: "east" }] },
  { plot: { x: [-516.35, -512.9], z: [AT_WALL, HEAD] }, floor: LEVEL.passage, rails: [] },
];

const BANK_WALLS: readonly Readonly<{ plot: Plot; top: number }>[] = [
  { plot: { x: [-527.2, -522.4], z: [SOUTH_EDGE, SOUTH_EDGE + 0.3] }, top: -3.5 },
  { plot: { x: [-523.3, -522.4], z: [TOE, SOUTH_EDGE] }, top: -5.05 },
  { plot: { x: [-518.4, -513.9], z: [SOUTH_EDGE, SOUTH_EDGE + 0.3] }, top: -6.6 },
  { plot: { x: [-523.3, -518.05], z: [HEAD, HEAD + 0.25] }, top: -6.9 },
  { plot: { x: [-514.45, -510.9], z: [HEAD, HEAD + 0.3] }, top: -10.9 },
  { plot: { x: [-527.2, -526.9], z: [HEAD, SOUTH_EDGE] }, top: -2.95 },
];

export function addHillcrestStairs(kit: Kit): void {
  for (const flight of FLIGHTS) addStairFlight(kit, flight, { wall: WALL, tread: TREAD, rail: RAIL });
  for (const { plot, floor, rails } of LANDINGS) {
    addSlab(kit, plot, { bottom: FOOT, top: floor - 0.2, material: WALL });
    addSlab(kit, plot, { bottom: floor - 0.2, top: floor, material: TREAD });
    for (const { side, from = 0, to = frameOf(plot, side).width } of rails) addLevelRail(kit, plot, { side, floor, from, to });
  }
  for (const { plot, top } of BANK_WALLS) addSlab(kit, plot, { bottom: FOOT, top, material: WALL });
}

function addSlab(kit: Kit, plot: Plot, { bottom, top, material }: Readonly<{ bottom: number; top: number; material: FacadeMaterial }>): void {
  const frame = frameOf(plot, "south");
  addBox(kit, frame, material, { x: frame.width / 2, bottom, top, width: frame.width, back: plot.z[0] - plot.z[1], front: 0 });
}

const POST_SPACING = 1.8;
function addLevelRail(kit: Kit, plot: Plot, { side, floor, from, to }: Readonly<{ side: Side; floor: number; from: number; to: number }>): void {
  const frame = frameOf(plot, side);
  for (const high of [0.5, 0.95]) addBox(kit, frame, RAIL, { x: (from + to) / 2, bottom: floor + high - 0.05, top: floor + high, width: to - from, back: -0.08, front: -0.03 });
  const bays = Math.max(1, Math.round((to - from) / POST_SPACING));
  for (let post = 0; post <= bays; post++) addBox(kit, frame, RAIL, { x: from + 0.03 + ((to - from - 0.06) * post) / bays, bottom: floor, top: floor + 0.95, width: 0.05, back: -0.08, front: -0.03 });
}

const landingDeck = ({ plot: { x, z }, floor }: Landing): Deck => ({ kind: "path", width: z[1] - z[0], points: x.map((end) => ({ x: end, y: floor, z: (z[0] + z[1]) / 2 })) });
const [toDock, passage] = [FLIGHTS.at(-1), LANDINGS.at(-1)].map((part) => (part === undefined ? undefined : "down" in part ? flightDeck(part) : landingDeck(part)));
export const hillcrestDecks: readonly Deck[] = [
  ...FLIGHTS.slice(0, -1).map(flightDeck), ...LANDINGS.slice(0, -1).map(landingDeck),
  { kind: "path", width: HEAD - AT_WALL, points: [...(passage?.points.slice(0, 1) ?? []), ...(toDock?.points ?? [])] },
];

const RAILINGS: readonly Plot[] = [
  { x: [-525.15, -524.95], z: [AT_WALL, TOE] }, { x: [-516.35, -516.15], z: [AT_WALL, TOE] },
  { x: [-523.3, -523.2], z: [HEAD, SOUTH_EDGE] }, { x: [-518.15, -518.05], z: [HEAD, SOUTH_EDGE] }, { x: [-514.45, -514.35], z: [HEAD, SOUTH_EDGE] },
];
export const hillcrestStairWalls: readonly Ring[] = [...BANK_WALLS.map(({ plot }) => plot), ...RAILINGS].map(ringOf);
