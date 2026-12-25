import { requirePresent } from "../../../src/invariant";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, sweepGeometry, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint } from "../../../src/architecture/parts";
import { addStepRail } from "../../../src/architecture/stepRail";
import { addWindowStrip, headsBetween, STRIP_REVEAL, stripOpening } from "../../../src/architecture/windowStrip";
import type { Coolers, WindowStrip } from "../../../src/architecture/windowStrip";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

export const BRICK: FacadeMaterial = "redBrick";
export const STONE: FacadeMaterial = "precast";
export const RAIL: FacadeMaterial = "bronze";
export const LEVEL = { foot: 1, main: 37.7, high: 40.35, low: 8.4, strip: 8.1 } as const;
const HEADS = headsBetween({ first: 7.4, pitch: 2.7, top: LEVEL.high });

const WEST = -780;
const EAST = -718;
const STEP_X = -723.3;
const HIGH_WEST = -735.2;
export const [NORTH, NORTH_EAST, SOUTH_EAST, SOUTH] = [263, 264, 276, 277] as const;
const SLOT_WALL = 9;
const SLOT_X = -778.8;
export const PORCH = { x: [-735, -727], back: 264.5, floor: 5.6, head: 7.5 } as const;

export const spot = (x: number, z: number): PlanPoint => ({ x, z });
type Span = readonly [north: number, south: number];
const EAST_END: readonly PlanPoint[] = [spot(STEP_X, NORTH), spot(STEP_X, NORTH_EAST), spot(EAST, NORTH_EAST), spot(EAST, SOUTH_EAST), spot(STEP_X, SOUTH_EAST), spot(STEP_X, SOUTH)];
const outlineOf = ([from, to]: Span): readonly PlanPoint[] => [spot(WEST, NORTH), ...EAST_END, spot(WEST, SOUTH), spot(WEST, to), spot(SLOT_X, to), spot(SLOT_X, from), spot(WEST, from)];
const HIGH_PART: readonly PlanPoint[] = [spot(HIGH_WEST, NORTH), ...EAST_END, spot(HIGH_WEST, SOUTH)];
const LOW_EAST: Plot = { x: [-723.8, -713], z: [NORTH_EAST, 281.1] };

export const ringFrom = (path: readonly PlanPoint[]): Ring => path.map(({ x, z }) => [x, z] as const);
const PORCH_NOTCH = [spot(PORCH.x[0], NORTH), spot(PORCH.x[0], PORCH.back), spot(PORCH.x[1], PORCH.back), spot(PORCH.x[1], NORTH)];
export const towerWalls = ({ slot }: StripTower): readonly Ring[] => [ringFrom(outlineOf(slot.z).flatMap((corner, index) => (index === 0 ? [corner, ...PORCH_NOTCH] : [corner]))), ringFrom(cornersOf(LOW_EAST))];

const stripAt = (x: number, bottom: number, coolers: Coolers): WindowStrip => ({ x, bottom, coolers, width: 2.8, top: LEVEL.main - 0.25, heads: HEADS, columns: 4, hasEdges: true });
const northStrip = (index: number, bottom: number, coolers: Coolers): WindowStrip => stripAt(9.2 + index * 7.68 - (EAST - STEP_X), bottom, coolers);
const southStrip = (index: number, bottom: number, coolers: Coolers): WindowStrip => stripAt(2.35 + index * 7.8, bottom, coolers);

const NORTH_FOOT = 4.9;
const SOUTH_FOOT = 4.5;
export const northStrips = (coolers: readonly Coolers[]): readonly WindowStrip[] => coolers.map((kind, index) => northStrip(index, index < 2 ? LEVEL.strip : NORTH_FOOT, kind));
export const SOUTH_STRIPS: readonly WindowStrip[] = (["both", "both", "both", "both", "both", "both", "none"] as const).map((kind, index) => southStrip(index, index < 5 ? SOUTH_FOOT : LEVEL.strip, kind));

export const DARK_STRIP = { top: LEVEL.main - 0.5, heads: HEADS, columns: 3, coolers: "none", hasEdges: false } as const;
const cornerGlass = (x: number, width: number): WindowStrip => ({ x, width, bottom: LEVEL.strip, top: LEVEL.high - 0.3, heads: HEADS, columns: 5, coolers: "none", hasEdges: false });
const EAST_STRIP: WindowStrip = { ...stripAt(6.2, LEVEL.strip, "both"), top: LEVEL.high - 0.25 };

const PLATFORM_X = [-737, -725.5] as const;
const RAMP = { from: -751, to: PLATFORM_X[0], z: 261.2, half: 0.85, low: 4.8 } as const;

type Steps = Readonly<{ x: number; half: number; top: number; front: number; rise: number; tread: number; count: number; rails: readonly number[] }>;
export type StripTower = Readonly<{ northCoolers: readonly Coolers[]; steps: Steps; slot: Readonly<{ z: Span; strips: readonly WindowStrip[] }> }>;

export const porchDecks = ({ steps: { x, half, top, front, rise, tread, count } }: StripTower): readonly Deck[] => [
  { points: [{ x, y: top - count * rise, z: front - count * tread }, { x, y: top, z: front }, { x, y: top, z: PORCH.back - 0.1 }], width: 2 * half, kind: "path" },
  { points: [{ x: RAMP.from, y: RAMP.low, z: RAMP.z }, { x: RAMP.to, y: PORCH.floor, z: RAMP.z }, { x, y: PORCH.floor, z: RAMP.z }], width: 2 * RAMP.half, kind: "path" },
];

export function addStripTower(kit: Kit, tower: StripTower): void {
  addTowerWalls(kit, tower);
  addRoofs(kit, outlineOf(tower.slot.z));
  addNorthPorch(kit, tower);
  addLowEast(kit);
}

export const acrossOf = ({ width }: FacadeFrame) => ({ x: width / 2, width });

function addTowerWalls(kit: Kit, { northCoolers, slot }: StripTower): void {
  const strips: Readonly<Record<number, readonly WindowStrip[]>> = { 0: northStrips(northCoolers), 2: [cornerGlass(3.1, 3.8)], 3: [EAST_STRIP], 4: [cornerGlass(2.5, 4.5)], 6: SOUTH_STRIPS, [SLOT_WALL]: slot.strips };
  const outline = outlineOf(slot.z);
  outline.forEach((from, index) => {
    const frame = facadeFrame(from, requirePresent(outline[(index + 1) % outline.length], "next tower corner"));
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

function addRoofs(kit: Kit, outline: readonly PlanPoint[]): void {
  addParapet(kit, outline, LEVEL.main);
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

function addNorthPorch(kit: Kit, { steps }: StripTower): void {
  const wall = facadeFrame(spot(WEST, NORTH), spot(STEP_X, NORTH));
  const { x, width } = porchOpening(wall);
  const depth = PORCH.back - NORTH;
  for (const side of [-1, 1]) addBox(kit, wall, BRICK, { x: x + side * (width / 2 + 0.1), bottom: PORCH.floor, top: PORCH.head, width: 0.2, back: -depth, front: -STRIP_REVEAL });
  addBox(kit, wall, STONE, { x, bottom: PORCH.head, top: PORCH.head + 0.1, width, back: -depth, front: -STRIP_REVEAL });
  const inner = facadeFrame(spot(PORCH.x[0], PORCH.back), spot(PORCH.x[1], PORCH.back));
  addCurtain(kit, inner, { left: 0, right: inner.width, bottom: PORCH.floor, top: PORCH.head, columns: 6, rows: 1, frameMaterial: "bronze" });
  addGlassDoors(kit, inner, { x: 1.9, floor: PORCH.floor - 0.6, frameMaterial: "bronze" });

  const [west, east] = PLATFORM_X;
  const front = frameOf({ x: PLATFORM_X, z: [steps.front, NORTH] }, "north");
  const wide = east - west;
  addBox(kit, front, "concrete", { x: wide / 2, bottom: PORCH.floor - 0.2, top: PORCH.floor, width: wide, back: -(PORCH.back - steps.front), front: 0 });
  addBox(kit, front, BRICK, { x: wide / 2, bottom: LEVEL.foot, top: PORCH.floor - 0.2, width: wide, back: steps.front - NORTH, front: -0.05 });
  const canopy = facadeFrame(spot(west, 259.9), spot(east, 259.9));
  for (const [bottom, top, inset] of [[7.55, 7.75, 0.12], [7.75, 7.9, 0.06], [7.9, 8.1, 0]] as const) addBox(kit, canopy, STONE, { ...acrossOf(canopy), width: canopy.width - 2 * inset, bottom, top, back: 259.9 - NORTH, front: -inset });

  addSteps(kit, front, { ...steps, x: east - steps.x, front: 0 });
  for (const x of [0.1, wide - 0.1]) for (const [from, to] of [[-2.6, -0.05]] as const) addLevelRail(kit, front, { x, from, to });
  addRamp(kit);
}

export function addSteps(kit: Kit, frame: FacadeFrame, { x, half, top, front, rise, tread, count, rails }: Steps): void {
  for (let step = 1; step < count; step++) addBox(kit, frame, "concrete", { x, bottom: LEVEL.foot, top: top - step * rise, width: 2 * half, back: front + (step - 1) * tread, front: front + step * tread });
  for (const share of rails) addStepRail(kit, frame, { x: x + share * (half - 0.05), floor: top, run: [front, front + count * tread], drop: count * rise, high: 0.95, material: RAIL });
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

export function addLowTop(kit: Kit, plot: Plot, sides: readonly ("north" | "east" | "south" | "west")[]): void {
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
