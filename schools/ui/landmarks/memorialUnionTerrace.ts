import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addWoodRailing } from "../../../src/architecture/georgian";
import { boxBetween, facadeFrame, sweepGeometry } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Deck, DeckPoint } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

export const TERRACE_FLOOR = -11.92;
const LEVEL = { floor: TERRACE_FLOOR, ground: -14.5, below: -17 } as const;
const BRICK: FacadeMaterial = "redBrick";
const STONE: FacadeMaterial = "smoothStone";
const RAIL = { height: 0.95, material: "paleMetal" } as const;
const CURB = { high: 0.14, wide: 0.3 } as const;
const RAMP = { wide: 2, wall: 0.9 } as const;
const STEPS = { wide: 1.9, landing: 1.7, risers: 16 } as const;

const spotsOf = (points: Ring): readonly PlanPoint[] => points.map(([x, z]) => ({ x, z }));
const STAIR_EDGE = { south: { x: -233.8, z: -199.9 }, north: { x: -227.9, z: -208.3 } } as const;
const EDGE_SOUTH = [...spotsOf([[-255.8, -185.9], [-251.4, -188], [-246, -190.2], [-241, -193.4], [-236, -198]]), STAIR_EDGE.south];
const EDGE_NORTH = [STAIR_EDGE.north, ...spotsOf([[-226.3, -212], [-224.6, -216.3], [-223.5, -222], [-222.8, -230.6], [-222.3, -236.5]])];
const EDGE_RAMP = spotsOf([[-220.3, -235.6], [-219.4, -237.8], [-217.2, -241], [-214.6, -243.2], [-211, -244.7], [-208.2, -245.2], [-204.7, -245.3]]);
const HOUSE = spotsOf([[-210.7, -232.6], [-210.7, -218.7], [-217.9, -218.4], [-236.2, -181.2], [-245.5, -180.3], [-257, -180.3]]);
const FLOOR = [...EDGE_SOUTH, ...EDGE_NORTH, ...EDGE_RAMP, ...HOUSE];

type Slope = readonly DeckPoint[];
const NORTH_RAMP: Slope = [{ x: -207.6, y: -13.1, z: -246.9 }, { x: -211.6, y: -12.86, z: -246.1 }, { x: -215.4, y: -12.57, z: -244.2 }, { x: -218.5, y: -12.28, z: -241.6 }, { x: -220.6, y: -12.04, z: -238.4 }, { x: -221.3, y: LEVEL.floor, z: -236 }];
const SOUTH_RAMP: Slope = [{ x: -256.4, y: LEVEL.floor, z: -183.6 }, { x: -259.6, y: -12.3, z: -182 }, { x: -262.4, y: -12.7, z: -179.3 }, { x: -264.2, y: -12.95, z: -175.5 }, { x: -265, y: -13.15, z: -171.5 }, { x: -265, y: -13.8, z: -163 }, { x: -265, y: -14.25, z: -156 }, { x: -265, y: LEVEL.ground, z: -149 }];

const lengthOf = (a: PlanPoint, b: PlanPoint): number => Math.hypot(b.x - a.x, b.z - a.z);
const STAIR_LENGTH = lengthOf(STAIR_EDGE.south, STAIR_EDGE.north);
const FORWARD = { x: (STAIR_EDGE.north.x - STAIR_EDGE.south.x) / STAIR_LENGTH, z: (STAIR_EDGE.north.z - STAIR_EDGE.south.z) / STAIR_LENGTH };
const stairSpot = (along: number, out: number): PlanPoint => ({ x: STAIR_EDGE.south.x + FORWARD.x * along + FORWARD.z * out, z: STAIR_EDGE.south.z + FORWARD.z * along - FORWARD.x * out });
const LANDING = [(STAIR_LENGTH - STEPS.landing) / 2, (STAIR_LENGTH + STEPS.landing) / 2] as const;
const stairHeight = (along: number): number => {
  const past = Math.max(LANDING[0] - along, along - LANDING[1], 0);
  return LEVEL.floor - Math.min(1, past / LANDING[0]) * (LEVEL.floor - LEVEL.ground);
};
const stairPoint = (along: number): DeckPoint => ({ ...stairSpot(along, STEPS.wide / 2), y: stairHeight(along) });

function besideSlope(slope: Slope, side: 1 | -1): DeckPoint[] {
  return slope.map(({ x, y, z }, index) => {
    const [from, to] = [slope[Math.max(0, index - 1)] ?? { x, z }, slope[Math.min(slope.length - 1, index + 1)] ?? { x, z }];
    const length = lengthOf(from, to);
    return { x: x + (side * (to.z - from.z) * RAMP.wide) / 2 / length, y, z: z - (side * (to.x - from.x) * RAMP.wide) / 2 / length };
  });
}
const SLOPE_WALLS: readonly Slope[] = [
  besideSlope(NORTH_RAMP, -1).toReversed(), besideSlope(SOUTH_RAMP, -1).toReversed(), besideSlope(SOUTH_RAMP, 1).slice(1),
  [0, ...LANDING, STAIR_LENGTH].map((along) => ({ ...stairSpot(along, STEPS.wide), y: stairHeight(along) })),
];

const thinRings = (path: readonly PlanPoint[]): readonly Ring[] => path.slice(1).map((to, index) => {
  const from = path[index] ?? to;
  const length = lengthOf(from, to) || 1;
  const aside = { x: ((to.z - from.z) / length) * (CURB.wide / 2), z: (-(to.x - from.x) / length) * (CURB.wide / 2) };
  return [[from.x + aside.x, from.z + aside.z], [to.x + aside.x, to.z + aside.z], [to.x - aside.x, to.z - aside.z], [from.x - aside.x, from.z - aside.z]] as const;
});
const RAILED: readonly (readonly PlanPoint[])[] = [
  [...EDGE_SOUTH, stairSpot(LANDING[0], 0)], [stairSpot(LANDING[1], 0), ...EDGE_NORTH], EDGE_RAMP,
];
export const unionTerraceWalls: readonly Ring[] = [...RAILED, ...SLOPE_WALLS].flatMap(thinRings);

const flat = (width: number, points: Ring): Deck => ({ kind: "path", width, points: points.map(([x, z]) => ({ x, y: LEVEL.floor, z })) });
export const unionTerraceDecks: readonly Deck[] = [
  flat(8.8, [[-255, -185.8], [-236, -185.8]]), flat(7, [[-236, -188.5], [-230.5, -199]]), flat(4.8, [[-230.5, -199], [-222.4, -215]]),
  flat(13, [[-216.4, -219], [-216.4, -233]]), flat(6, [[-213.5, -231], [-208.3, -242.6]]), flat(6, [[-216.4, -231], [-215.5, -239.3]]), flat(5, [[-222.4, -215], [-219.5, -221]]),
  { kind: "path", width: RAMP.wide, points: [{ x: -204.5, y: -13.1, z: -247.2 }, ...NORTH_RAMP] }, { kind: "path", width: RAMP.wide, points: SOUTH_RAMP },
  { kind: "path", width: STEPS.wide, points: [0, ...LANDING, STAIR_LENGTH].map(stairPoint) },
  { kind: "path", width: STEPS.landing, points: [{ ...stairSpot(STAIR_LENGTH / 2, STEPS.wide / 2), y: LEVEL.floor }, { ...stairSpot(STAIR_LENGTH / 2, -2), y: LEVEL.floor }] },
];

export function addUnionTerrace(kit: Kit): void {
  addPlane(kit, { outline: FLOOR, height: LEVEL.floor, material: "concrete", facing: "up" });
  addWall(kit, { path: [...EDGE_SOUTH, ...EDGE_NORTH, ...EDGE_RAMP], closed: false, bottom: LEVEL.below, top: LEVEL.floor, material: BRICK });
  for (const path of RAILED) addRailedEdge(kit, path);
  for (const slope of [NORTH_RAMP, SOUTH_RAMP]) addSlopeFloor(kit, slope);
  for (const wall of SLOPE_WALLS) addSlopeWall(kit, wall);
  addDoubleSteps(kit);
}

function addRailedEdge(kit: Kit, path: readonly PlanPoint[]): void {
  const top = LEVEL.floor + CURB.high;
  kit.add(STONE, sweepGeometry({ path, closed: false, profile: [{ out: 0.05, y: LEVEL.floor - 0.1 }, { out: 0.05, y: top }, { out: -CURB.wide, y: top }, { out: -CURB.wide, y: LEVEL.floor }] }));
  path.slice(1).forEach((to, index) => {
    const frame = facadeFrame(path[index] ?? to, to);
    addWoodRailing(kit, frame, { left: 0, right: frame.width, floor: top, ...RAIL });
  });
}

function eachSpan(slope: Slope, build: (from: DeckPoint, to: DeckPoint) => void): void {
  slope.slice(1).forEach((to, index) => build(slope[index] ?? to, to));
}

function addSlopeFloor(kit: Kit, slope: Slope): void {
  const [left, right] = [besideSlope(slope, 1), besideSlope(slope, -1)];
  slope.slice(1).forEach((_, index) => {
    const [a, b, c, d] = [left[index], left[index + 1], right[index + 1], right[index]];
    if (a === undefined || b === undefined || c === undefined || d === undefined) return;
    const heights = new Map([a, b, c, d].map(({ x, y, z }) => [`${x},${z}`, y]));
    addPlane(kit, { outline: [a, b, c, d], height: ({ x, z }) => heights.get(`${x},${z}`) ?? a.y, material: "concrete", facing: "up" });
  });
}

function addSlopeWall(kit: Kit, wall: Slope): void {
  eachSpan(wall, (from, to) => {
    const length = lengthOf(from, to);
    const aside = { x: ((to.z - from.z) / length) * CURB.wide, z: (-(to.x - from.x) / length) * CURB.wide };
    const outline = [from, to, { x: to.x - aside.x, z: to.z - aside.z }, { x: from.x - aside.x, z: from.z - aside.z }];
    const along = ({ x, z }: PlanPoint): number => {
      const share = ((x - from.x) * (to.x - from.x) + (z - from.z) * (to.z - from.z)) / length ** 2;
      return from.y + RAMP.wall + (to.y - from.y) * share;
    };
    addWall(kit, { path: outline, closed: true, bottom: LEVEL.below, top: along, material: BRICK });
    addPlane(kit, { outline, height: along, material: STONE, facing: "up" });
  });
}

function addDoubleSteps(kit: Kit): void {
  const going = LANDING[0] / STEPS.risers;
  const block = (start: number, end: number, top: number): void => {
    const frame = facadeFrame(stairSpot(start, 0), stairSpot(end, 0));
    kit.add("concrete", boxBetween([0, LEVEL.below, 0], [frame.width, top, STEPS.wide - CURB.wide / 2]), frame.matrix);
  };
  block(...LANDING, LEVEL.floor);
  for (let step = 1; step < STEPS.risers; step++) {
    const top = LEVEL.floor - (step * (LEVEL.floor - LEVEL.ground)) / STEPS.risers;
    block(LANDING[0] - step * going, LANDING[0] - (step - 1) * going, top);
    block(LANDING[1] + (step - 1) * going, LANDING[1] + step * going, top);
  }
}
