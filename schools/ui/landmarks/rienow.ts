import type { BufferGeometry } from "three";
import { requirePresent } from "../../../src/invariant";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, sweepGeometry, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint } from "../../../src/architecture/parts";
import { addStepRail } from "../../../src/architecture/stepRail";
import { addWindowStrip, headsBetween, STRIP_REVEAL, stripOpening } from "../../../src/architecture/windowStrip";
import type { Coolers, WindowStrip } from "../../../src/architecture/windowStrip";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";
import { addRienowYard } from "./rienowYard";

export const RIENOW_ID = 117021879;

const BRICK: FacadeMaterial = "redBrick";
const STONE: FacadeMaterial = "precast";
const RAIL: FacadeMaterial = "bronze";
const LEVEL = { foot: 1, main: 37.7, high: 40.35, low: 8.4, strip: 8.1 } as const;
const HEADS = headsBetween({ first: 7.4, pitch: 2.7, top: LEVEL.high });

const WEST = -780;
const EAST = -718;
const STEP_X = -723.3;
const HIGH_WEST = -735.2;
const [NORTH, NORTH_EAST, SOUTH_EAST, SOUTH] = [263, 264, 276, 277] as const;
const SLOT = { x: -778.8, z: [267, 270] } as const;
const PORCH = { x: [-735, -727], back: 264.5, floor: 5.6, head: 7.5 } as const;

const spot = (x: number, z: number): PlanPoint => ({ x, z });
const TOWER: readonly PlanPoint[] = [spot(WEST, NORTH), spot(STEP_X, NORTH), spot(STEP_X, NORTH_EAST), spot(EAST, NORTH_EAST), spot(EAST, SOUTH_EAST), spot(STEP_X, SOUTH_EAST), spot(STEP_X, SOUTH), spot(WEST, SOUTH), spot(WEST, SLOT.z[1]), spot(SLOT.x, SLOT.z[1]), spot(SLOT.x, SLOT.z[0]), spot(WEST, SLOT.z[0])];
const HIGH_PART: readonly PlanPoint[] = [spot(HIGH_WEST, NORTH), ...TOWER.slice(1, 7), spot(HIGH_WEST, SOUTH)];
const LOW_SOUTH: Plot = { x: [-742, -723.8], z: [SOUTH, 285.2] };
const LOW_EAST: Plot = { x: [-723.8, -713], z: [NORTH_EAST, 281.1] };

const ringFrom = (path: readonly PlanPoint[]): Ring => path.map(({ x, z }) => [x, z] as const);
const TOWER_WITH_PORCH = [spot(WEST, NORTH), spot(PORCH.x[0], NORTH), spot(PORCH.x[0], PORCH.back), spot(PORCH.x[1], PORCH.back), spot(PORCH.x[1], NORTH), ...TOWER.slice(1)];
export const rienowWalls: readonly Ring[] = [ringFrom(TOWER_WITH_PORCH), ...[LOW_SOUTH, LOW_EAST].map((plot) => ringFrom(cornersOf(plot)))];

const stripAt = (x: number, bottom: number, coolers: Coolers): WindowStrip => ({ x, bottom, coolers, width: 2.8, top: LEVEL.main - 0.25, heads: HEADS, columns: 4, hasEdges: true });
const northStrip = (index: number, bottom: number, coolers: Coolers): WindowStrip => stripAt(9.2 + index * 7.68 - (EAST - STEP_X), bottom, coolers);
const southStrip = (index: number, bottom: number, coolers: Coolers): WindowStrip => stripAt(2.35 + index * 7.8, bottom, coolers);

export const RIENOW_STRIPS: Readonly<Record<"north" | "south", readonly WindowStrip[]>> = {
  north: [northStrip(0, LEVEL.strip, "right"), northStrip(1, LEVEL.strip, "both"), northStrip(2, 4.9, "both"), northStrip(3, 4.9, "none"), northStrip(4, 4.9, "both"), northStrip(5, 4.9, "both"), northStrip(6, 4.9, "both")],
  south: [0, 1, 2, 3, 4].map((index) => southStrip(index, 4.5, "both")).concat([southStrip(5, LEVEL.strip, "both"), southStrip(6, LEVEL.strip, "none")]),
};
const cornerGlass = (x: number, width: number): WindowStrip => ({ x, width, bottom: LEVEL.strip, top: LEVEL.high - 0.3, heads: HEADS, columns: 5, coolers: "none", hasEdges: false });
const EAST_STRIP: WindowStrip = { ...stripAt(6.2, LEVEL.strip, "both"), top: LEVEL.high - 0.25 };

const SOUTH_STEPS = { x: -729.2, half: 2.6, top: 4, front: 288.6, rise: 0.17, tread: 0.34, count: 7 } as const;
const NORTH_STEPS = { x: -730.9, half: 4.1, top: PORCH.floor, front: 257, rise: 0.17, tread: 0.33, count: 5 } as const;
const PLATFORM: Plot = { x: [-737, -725.5], z: [NORTH_STEPS.front, NORTH] };
const RAMP = { from: -751, to: PLATFORM.x[0], z: 261.2, half: 0.85, low: 4.8 } as const;

export const rienowDecks: readonly Deck[] = [
  { points: [{ x: SOUTH_STEPS.x, y: SOUTH_STEPS.top - SOUTH_STEPS.count * SOUTH_STEPS.rise, z: SOUTH_STEPS.front + SOUTH_STEPS.count * SOUTH_STEPS.tread }, { x: SOUTH_STEPS.x, y: SOUTH_STEPS.top, z: SOUTH_STEPS.front }, { x: SOUTH_STEPS.x, y: SOUTH_STEPS.top, z: LOW_SOUTH.z[1] + 0.1 }], width: 2 * SOUTH_STEPS.half, kind: "path" },
  { points: [{ x: NORTH_STEPS.x, y: NORTH_STEPS.top - NORTH_STEPS.count * NORTH_STEPS.rise, z: NORTH_STEPS.front - NORTH_STEPS.count * NORTH_STEPS.tread }, { x: NORTH_STEPS.x, y: NORTH_STEPS.top, z: NORTH_STEPS.front }, { x: NORTH_STEPS.x, y: NORTH_STEPS.top, z: PORCH.back - 0.1 }], width: 2 * NORTH_STEPS.half, kind: "path" },
  { points: [{ x: RAMP.from, y: RAMP.low, z: RAMP.z }, { x: RAMP.to, y: PORCH.floor, z: RAMP.z }, { x: NORTH_STEPS.x, y: PORCH.floor, z: RAMP.z }], width: 2 * RAMP.half, kind: "path" },
];

export function buildRienow(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addTowerWalls(kit);
  addRoofs(kit);
  addNorthPorch(kit);
  addLowSouth(kit);
  addLowEast(kit);
  addSouthSteps(kit);
  addRienowYard(kit);
  return kit.build();
}

const acrossOf = ({ width }: FacadeFrame) => ({ x: width / 2, width });

function addTowerWalls(kit: Kit): void {
  const strips: Readonly<Record<number, readonly WindowStrip[]>> = { 0: RIENOW_STRIPS.north, 2: [cornerGlass(3.1, 3.8)], 3: [EAST_STRIP], 4: [cornerGlass(2.5, 4.5)], 6: RIENOW_STRIPS.south };
  TOWER.forEach((from, index) => {
    const frame = facadeFrame(from, requirePresent(TOWER[(index + 1) % TOWER.length], "next tower corner"));
    const top = index >= 1 && index <= 5 ? LEVEL.high : LEVEL.main;
    const own = strips[index] ?? [];
    const porch: readonly Opening[] = index === 0 ? [porchOpening(frame)] : [];
    kit.add(BRICK, wallGeometry({ width: frame.width, bottom: LEVEL.foot, top, openings: [...own.map(stripOpening), ...porch], reveal: STRIP_REVEAL }), frame.matrix);
    for (const strip of own) addWindowStrip(kit, frame, strip);
  });
}

function porchOpening(frame: FacadeFrame): Opening {
  const [west, east] = PORCH.x;
  return { x: STEP_X - (west + east) / 2, bottom: PORCH.floor, width: Math.min(east - west, frame.width), height: PORCH.head - PORCH.floor };
}

function addParapet(kit: Kit, path: readonly PlanPoint[], top: number): void {
  const [high, out, thick, drop] = [0.25, 0.06, 0.4, 0.45];
  kit.add(BRICK, sweepGeometry({ path, closed: true, profile: [{ out: -thick, y: top }, { out: -thick, y: top - drop }] }));
  kit.add(STONE, sweepGeometry({ path, closed: true, profile: [{ out: 0, y: top - high }, { out, y: top - high }, { out, y: top }, { out: -thick, y: top }] }));
  addPlane(kit, { outline: path, height: top - drop, material: "roof", facing: "up" });
}

const TOP_WINDOWS = { from: -734.2, to: -727.4, bottom: 38.05, top: 39.85 } as const;
const ROOF_BOXES: readonly Readonly<{ plot: Plot; top: number }>[] = [{ plot: { x: [-778, -773.4], z: [267, 269] }, top: 39.5 }, { plot: { x: [-727, -724.8], z: [264.6, 268] }, top: 40.9 }];

function addRoofs(kit: Kit): void {
  addParapet(kit, TOWER, LEVEL.main);
  HIGH_PART.forEach((from, index) => {
    const to = requirePresent(HIGH_PART[(index + 1) % HIGH_PART.length], "next penthouse corner");
    const isAboveMain = index === 0 || index >= 6;
    if (isAboveMain) kit.add(BRICK, wallGeometry({ width: facadeFrame(from, to).width, bottom: LEVEL.main - 0.5, top: LEVEL.high, openings: [], reveal: 0 }), facadeFrame(from, to).matrix);
  });
  addParapet(kit, HIGH_PART, LEVEL.high);
  const span = { width: TOP_WINDOWS.to - TOP_WINDOWS.from, middle: (TOP_WINDOWS.to + TOP_WINDOWS.from) / 2 };
  const north = facadeFrame(spot(HIGH_WEST, NORTH), spot(STEP_X, NORTH));
  const south = facadeFrame(spot(STEP_X, SOUTH), spot(HIGH_WEST, SOUTH));
  for (const [frame, x] of [[north, STEP_X - span.middle], [south, span.middle - HIGH_WEST]] as const) {
    addCurtain(kit, frame, { left: x - span.width / 2, right: x + span.width / 2, bottom: TOP_WINDOWS.bottom, top: TOP_WINDOWS.top, columns: 5, rows: 1, glass: "glass", frameMaterial: "bronzePanel" });
  }
  for (const { plot, top } of ROOF_BOXES) for (const side of ["north", "east", "south", "west"] as const) {
    const frame = frameOf(plot, side);
    addBox(kit, frame, "lightMetal", { ...acrossOf(frame), bottom: LEVEL.main - 0.5, top, back: -0.6, front: 0 });
  }
}

function addNorthPorch(kit: Kit): void {
  const wall = facadeFrame(spot(WEST, NORTH), spot(STEP_X, NORTH));
  const { x, width } = porchOpening(wall);
  const depth = PORCH.back - NORTH;
  for (const side of [-1, 1]) addBox(kit, wall, BRICK, { x: x + side * (width / 2 + 0.1), bottom: PORCH.floor, top: PORCH.head, width: 0.2, back: -depth, front: -STRIP_REVEAL });
  addBox(kit, wall, STONE, { x, bottom: PORCH.head, top: PORCH.head + 0.1, width, back: -depth, front: -STRIP_REVEAL });
  const inner = facadeFrame(spot(PORCH.x[0], PORCH.back), spot(PORCH.x[1], PORCH.back));
  addCurtain(kit, inner, { left: 0, right: inner.width, bottom: PORCH.floor, top: PORCH.head, columns: 6, rows: 1, frameMaterial: "bronze" });
  addGlassDoors(kit, inner, { x: 1.9, floor: PORCH.floor - 0.6, frameMaterial: "bronze" });

  const front = frameOf(PLATFORM, "north");
  const wide = PLATFORM.x[1] - PLATFORM.x[0];
  addBox(kit, front, "concrete", { x: wide / 2, bottom: PORCH.floor - 0.2, top: PORCH.floor, width: wide, back: -(PORCH.back - PLATFORM.z[0]), front: 0 });
  addBox(kit, front, BRICK, { x: wide / 2, bottom: LEVEL.foot, top: PORCH.floor - 0.2, width: wide, back: NORTH_STEPS.front - NORTH, front: -0.05 });
  const canopy = facadeFrame(spot(PLATFORM.x[0], 259.9), spot(PLATFORM.x[1], 259.9));
  for (const [bottom, top, inset] of [[7.55, 7.75, 0.12], [7.75, 7.9, 0.06], [7.9, 8.1, 0]] as const) addBox(kit, canopy, STONE, { ...acrossOf(canopy), width: canopy.width - 2 * inset, bottom, top, back: 259.9 - NORTH, front: -inset });

  addSteps(kit, front, { ...NORTH_STEPS, x: PLATFORM.x[1] - NORTH_STEPS.x, front: 0 });
  for (const x of [0.1, wide - 0.1]) for (const [from, to] of [[-2.6, -0.05]] as const) addLevelRail(kit, front, { x, from, to });
  addRamp(kit);
}

type Steps = Readonly<{ x: number; half: number; top: number; front: number; rise: number; tread: number; count: number }>;

function addSteps(kit: Kit, frame: FacadeFrame, { x, half, top, front, rise, tread, count }: Steps): void {
  for (let step = 1; step < count; step++) addBox(kit, frame, "concrete", { x, bottom: LEVEL.foot, top: top - step * rise, width: 2 * half, back: front + (step - 1) * tread, front: front + step * tread });
  for (const share of [-1, -0.33, 0.33, 1]) addStepRail(kit, frame, { x: x + share * (half - 0.05), floor: top, run: [front, front + count * tread], drop: count * rise, high: 0.95, material: RAIL });
}

function addLevelRail(kit: Kit, frame: FacadeFrame, { x, from, to }: Readonly<{ x: number; from: number; to: number }>): void {
  for (const height of [0.25, 0.5, 0.75, 1]) addBox(kit, frame, RAIL, { x, bottom: PORCH.floor + height - 0.03, top: PORCH.floor + height + 0.02, width: 0.05, back: from, front: to });
  for (const out of [from, to]) addBox(kit, frame, RAIL, { x, bottom: PORCH.floor, top: PORCH.floor + 1.02, width: 0.06, back: out - 0.03, front: out + 0.03 });
}

function addRamp(kit: Kit): void {
  const length = RAMP.to - RAMP.from;
  const drop = PORCH.floor - RAMP.low;
  const down = facadeFrame(spot(RAMP.to, RAMP.z + RAMP.half), spot(RAMP.to, RAMP.z - RAMP.half));
  const slabs = 28;
  for (let slab = 0; slab < slabs; slab++) {
    const share = (slab + 0.5) / slabs;
    addBox(kit, down, "concrete", { x: RAMP.half, bottom: LEVEL.foot, top: PORCH.floor - share * drop, width: 2 * RAMP.half, back: (slab * length) / slabs, front: ((slab + 1) * length) / slabs });
  }
  for (const x of [0.05, 2 * RAMP.half - 0.05]) for (let bay = 0; bay < 6; bay++) {
    const from = (bay * length) / 6;
    addStepRail(kit, down, { x, floor: PORCH.floor - (bay * drop) / 6, run: [from, from + length / 6], drop: drop / 6, high: 1, material: RAIL });
  }
}

const SOUTH_WINDOW = { x: -737.8, width: 3.9, bottom: 5.2, top: 7.6 } as const;
const SOUTH_DOOR = { x: -728.8, width: 3.7, top: 7.7 } as const;
const YARD = { floor: 1.35, head: 4.4 } as const;

function addLowSouth(kit: Kit): void {
  const [west, east] = LOW_SOUTH.x;
  const frame = frameOf(LOW_SOUTH, "south");
  const door: Opening = { x: SOUTH_DOOR.x - west, bottom: SOUTH_STEPS.top, width: SOUTH_DOOR.width, height: SOUTH_DOOR.top - SOUTH_STEPS.top };
  kit.add(BRICK, wallGeometry({ width: frame.width, bottom: LEVEL.foot, top: LEVEL.low, openings: [door], reveal: 0.35 }), frame.matrix);
  for (const side of ["east", "west"] as const) kit.add(BRICK, wallGeometry({ width: frameOf(LOW_SOUTH, side).width, bottom: LEVEL.foot, top: LEVEL.low, openings: [], reveal: 0 }), frameOf(LOW_SOUTH, side).matrix);
  addLowTop(kit, LOW_SOUTH, ["south", "west", "east"]);

  const inside = facadeFrame(spot(east, LOW_SOUTH.z[1] - 0.35), spot(west, LOW_SOUTH.z[1] - 0.35));
  addCurtain(kit, inside, { left: door.x - door.width / 2, right: door.x + door.width / 2, bottom: door.bottom, top: SOUTH_DOOR.top, columns: 4, rows: 2, frameMaterial: "steel" });
  addGlassDoors(kit, inside, { x: door.x + 0.05, floor: door.bottom, frameMaterial: "steel" });

  const { x, width, bottom, top } = SOUTH_WINDOW;
  addBox(kit, frame, STONE, { x: x - west, bottom: bottom - 0.15, top: top + 0.15, width: width + 0.3, back: 0, front: 0.32 });
  addCurtain(kit, facadeFrame(spot(east, LOW_SOUTH.z[1] + 0.3), spot(west, LOW_SOUTH.z[1] + 0.3)), { left: x - west - width / 2, right: x - west + width / 2, bottom, top, columns: 4, rows: 1, glass: "glass", frameMaterial: "bronze" });

  const shutter = { x: 1.5, width: 2.5 };
  addBox(kit, frame, "door", { x: 3.6, bottom: YARD.floor, top: YARD.head, width: 7, back: 0, front: 0.05 });
  for (let slat = 0; slat < 9; slat++) addBox(kit, frame, "steelSheet", { ...shutter, bottom: YARD.floor + slat * 0.32, top: YARD.floor + slat * 0.32 + 0.29, back: 0.05, front: 0.1 });
  addBox(kit, frame, "glass", { x: 3.7, bottom: YARD.floor + 0.9, top: YARD.head - 0.15, width: 0.9, back: 0.05, front: 0.08 });
}

function addLowTop(kit: Kit, plot: Plot, sides: readonly ("north" | "east" | "south" | "west")[]): void {
  addPlane(kit, { outline: cornersOf(plot), height: LEVEL.low - 0.25, material: "roof", facing: "up" });
  for (const side of sides) {
    const frame = frameOf(plot, side);
    addBox(kit, frame, STONE, { ...acrossOf(frame), bottom: LEVEL.low - 0.45, top: LEVEL.low, back: -0.35, front: 0.07 });
  }
}

const ARCHES = { centers: [3.2, 8.55, 13.9], width: 4.6, sill: 4.45, springing: 6.1, rise: 1.3 } as const;
const ARCH_DEPTH = 0.55;

function addLowEast(kit: Kit): void {
  const east = frameOf(LOW_EAST, "east");
  const { centers, ...arch } = ARCHES;
  addLowArchWall(kit, east, { bottom: LEVEL.foot, top: LEVEL.low, depth: ARCH_DEPTH, wall: STONE, trim: STONE, arches: centers.map((x) => ({ ...arch, x, crown: "round", panes: [5, 1] })) });
  const behindArches: Plot = { x: [LOW_EAST.x[0], LOW_EAST.x[1] - ARCH_DEPTH], z: LOW_EAST.z };
  for (const side of ["north", "south"] as const) {
    const frame = frameOf(behindArches, side);
    kit.add(BRICK, wallGeometry({ width: frame.width, bottom: LEVEL.foot, top: LEVEL.low, openings: [], reveal: 0 }), frame.matrix);
  }
  addLowTop(kit, LOW_EAST, ["north", "south", "east"]);
}

function addSouthSteps(kit: Kit): void {
  const landing: Plot = { x: [SOUTH_STEPS.x - SOUTH_STEPS.half, SOUTH_STEPS.x + SOUTH_STEPS.half + 0.9], z: [LOW_SOUTH.z[1], SOUTH_STEPS.front] };
  const front = frameOf(landing, "south");
  addBox(kit, front, "concrete", { ...acrossOf(front), bottom: SOUTH_STEPS.top - 0.2, top: SOUTH_STEPS.top, back: landing.z[0] - landing.z[1], front: 0 });
  addBox(kit, front, BRICK, { ...acrossOf(front), bottom: LEVEL.foot, top: SOUTH_STEPS.top - 0.2, back: landing.z[0] - landing.z[1], front: -0.05 });
  addSteps(kit, front, { ...SOUTH_STEPS, x: SOUTH_STEPS.half, front: 0 });
  for (const [from, to, top] of [[-3.4, 0, 5.9], [0, 1.3, 5.4], [1.3, 3, 4.5]] as const) {
    addBox(kit, front, BRICK, { x: -0.2, bottom: LEVEL.foot, top: top - 0.16, width: 0.36, back: from, front: to });
    addBox(kit, front, STONE, { x: -0.2, bottom: top - 0.16, top, width: 0.44, back: from, front: to + 0.04 });
  }
}
