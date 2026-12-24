import { ringOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { boxBetween } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

const LEVEL = { floor: -13.1, ground: -15.03, below: -16.4, wallTop: -12.2 } as const;
const WEST_END = -208.2;
const NORTH = { narrow: -250.5, wide: -253.1 } as const;
const LIGHT_WELL = { west: -203.2, east: -192.4, north: -246.5 } as const;
const HOUSE_WALL = -245.1;
const RAMP_MOUTH = -248;
const FLOORS: readonly Plot[] = [
  { x: [WEST_END, LIGHT_WELL.west], z: [NORTH.narrow, HOUSE_WALL] },
  { x: [LIGHT_WELL.west, -196], z: [NORTH.narrow, LIGHT_WELL.north] },
  { x: [-196, LIGHT_WELL.east], z: [NORTH.wide, LIGHT_WELL.north] },
  { x: [LIGHT_WELL.east, -178.5], z: [NORTH.wide, HOUSE_WALL] },
];
const STEPS = { west: -199.8, east: -196, north: -252.8, south: -250.5, risers: 12 } as const;
const WALL = 0.32;
const CAP = { over: 0.05, high: 0.12 } as const;
const PARAPETS: readonly Plot[] = [
  { x: [-200, -178.5], z: [NORTH.wide, NORTH.wide + WALL] },
  { x: [WEST_END, STEPS.east], z: [NORTH.narrow, NORTH.narrow + WALL] },
  { x: [WEST_END, WEST_END + WALL], z: [NORTH.narrow + WALL, RAMP_MOUTH] },
  { x: [LIGHT_WELL.west, LIGHT_WELL.east], z: [LIGHT_WELL.north - WALL, LIGHT_WELL.north] },
  { x: [LIGHT_WELL.west - WALL, LIGHT_WELL.west], z: [LIGHT_WELL.north - WALL, HOUSE_WALL] },
  { x: [LIGHT_WELL.east, LIGHT_WELL.east + WALL], z: [LIGHT_WELL.north - WALL, HOUSE_WALL] },
];

export const UNION_WALKWAY_STEPS: Ring = [[-202, -253], [-195.5, -253], [-195.5, -249.5], [-202, -249.5]];
export const unionWalkwayWalls: readonly Ring[] = PARAPETS.map(ringOf);
const STEP_LINE = (STEPS.north + STEPS.south) / 2;
export const unionWalkwayDecks: readonly Deck[] = [
  { kind: "path", width: 3.4, points: [{ x: -206, y: LEVEL.floor, z: -248.6 }, { x: -180, y: LEVEL.floor, z: -248.6 }] },
  { kind: "path", width: STEPS.south - STEPS.north, points: [{ x: STEPS.west, y: LEVEL.ground, z: STEP_LINE }, { x: STEPS.east, y: LEVEL.floor, z: STEP_LINE }, { x: -180, y: LEVEL.floor, z: STEP_LINE }] },
];

const boxOf = ({ x, z }: Plot, bottom: number, top: number): ReturnType<typeof boxBetween> => boxBetween([x[0], bottom, z[0]], [x[1], top, z[1]]);

export function addUnionWalkway(kit: Kit): void {
  for (const plot of FLOORS) {
    kit.add("redBrick", boxOf(plot, LEVEL.below, LEVEL.floor - 0.12));
    kit.add("concrete", boxOf(plot, LEVEL.floor - 0.12, LEVEL.floor));
  }
  for (const plot of PARAPETS) {
    kit.add("redBrick", boxOf(plot, LEVEL.below, LEVEL.wallTop - CAP.high));
    const wider: Plot = { x: [plot.x[0] - CAP.over, plot.x[1] + CAP.over], z: [plot.z[0] - CAP.over, plot.z[1] + CAP.over] };
    kit.add("smoothStone", boxOf(wider, LEVEL.wallTop - CAP.high, LEVEL.wallTop));
  }
  const [going, rise] = [(STEPS.east - STEPS.west) / (STEPS.risers - 1), (LEVEL.floor - LEVEL.ground) / STEPS.risers];
  for (let step = 1; step < STEPS.risers; step++) {
    kit.add("concrete", boxBetween([STEPS.west + (step - 1) * going, LEVEL.below, STEPS.north], [STEPS.east, LEVEL.ground + step * rise, STEPS.south]));
  }
}
