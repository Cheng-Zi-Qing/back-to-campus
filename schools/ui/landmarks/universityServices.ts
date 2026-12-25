import type { BufferGeometry } from "three";
import { requirePresent } from "../../../src/invariant";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addSlantedBlock } from "../../../src/architecture/slantedBlock";
import type { Slope } from "../../../src/architecture/slantedBlock";
import { addSunshade } from "../../../src/architecture/sunshade";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import { addBench, addLitterBin } from "../../../src/architecture/yardFurniture";
import type { Ring } from "../../../src/world/rings";

export const UNIVERSITY_SERVICES_ID = 116272042;

const BRICK: FacadeMaterial = "redBrick";
const BELT: FacadeMaterial = "precast";
const BASE: FacadeMaterial = "rubbleStone";
const STONE: FacadeMaterial = "sandPanel";
const FRAME: FacadeMaterial = "bronze";
const METAL: FacadeMaterial = "bronze";

const LEVEL = { foot: -15, ground: -13.75, base: -12.75, roof: -0.5, glass: -0.22, brick: 0.25, stone: 0.82 } as const;
const HIGH = 2.1;
const UPPER_SILLS = [-4.1, -8.5] as const;
const LOW_SILL = -12.75;
const WEST_LOW = { sill: -13.05, high: 2.45 } as const;

const NORTH = 778;
const SOUTH = 828.1;
const MAIN = { west: -56.5, east: -25.2 } as const;
const GLASS = { north: 779, south: 827.1, east: -26.2, eastNorth: 779.2, eastSouth: 826.9, west: -67 } as const;
const EAST = { x: -22.5, north: 785.9, south: 821.1, middle: 803.5, notch: 1.2, notchX: -23.7 } as const;
const ARC = { x: -69, z: 803.2, radius: 69 } as const;
const STONE_ENDS = { north: 777.7, south: 828.9, returnX: -61.5 } as const;
const CENTER_GLASS = { north: 794.3, south: 804.2 } as const;

export const STONE_WINDOWS = [[780.6, 784.1, 787.7, 791.4], [806.6, 810.4, 814.2, 817.8, 821.6, 825.3]] as const;

const onArc = (z: number): PlanPoint => ({ x: ARC.x + ARC.radius - Math.sqrt(ARC.radius ** 2 - (z - ARC.z) ** 2), z });
const facetsOf = (windows: readonly number[], north: number, south: number): readonly PlanPoint[] =>
  [south, ...windows.slice(1).map((z, index) => (z + requirePresent(windows[index], "window before")) / 2).toReversed(), north].map(onArc);
const NORTH_STONE = facetsOf(STONE_WINDOWS[0], STONE_ENDS.north, CENTER_GLASS.north);
const SOUTH_STONE = facetsOf(STONE_WINDOWS[1], CENTER_GLASS.south, STONE_ENDS.south);

const NORTH_RUN: readonly PlanPoint[] = [{ x: GLASS.west, z: CENTER_GLASS.north }, ...NORTH_STONE, { x: STONE_ENDS.returnX, z: STONE_ENDS.north }, { x: STONE_ENDS.returnX, z: GLASS.north }];
const SOUTH_RUN: readonly PlanPoint[] = [{ x: STONE_ENDS.returnX, z: GLASS.south }, { x: STONE_ENDS.returnX, z: STONE_ENDS.south }, ...SOUTH_STONE, { x: GLASS.west, z: CENTER_GLASS.south }];
const NORTH_BRICK: readonly PlanPoint[] = [{ x: MAIN.west, z: GLASS.north }, { x: MAIN.west, z: NORTH }, { x: MAIN.east, z: NORTH }, { x: MAIN.east, z: GLASS.eastNorth }, { x: GLASS.east, z: GLASS.eastNorth }];
const SOUTH_BRICK: readonly PlanPoint[] = [{ x: GLASS.east, z: GLASS.eastSouth }, { x: MAIN.east, z: GLASS.eastSouth }, { x: MAIN.east, z: SOUTH }, { x: MAIN.west, z: SOUTH }, { x: MAIN.west, z: GLASS.south }];
const NOTCH = [EAST.middle - EAST.notch, EAST.middle + EAST.notch] as const;
const NORTH_EAST: readonly PlanPoint[] = [{ x: GLASS.east, z: EAST.north }, { x: EAST.x, z: EAST.north }, { x: EAST.x, z: NOTCH[0] }, { x: EAST.notchX, z: NOTCH[0] }];
const SOUTH_EAST: readonly PlanPoint[] = [{ x: EAST.notchX, z: NOTCH[1] }, { x: EAST.x, z: NOTCH[1] }, { x: EAST.x, z: EAST.south }, { x: GLASS.east, z: EAST.south }];
const OUTLINE = [...NORTH_RUN, ...NORTH_BRICK, ...NORTH_EAST, ...SOUTH_EAST, ...SOUTH_BRICK, ...SOUTH_RUN];

const BLADE: Plot = { x: [-69.3, -62], z: [800.1, 801.4] };
const YARD: Plot = { x: [-44, -27], z: [832, 839] };

export const universityServicesWalls: readonly Ring[] = [OUTLINE.map(({ x, z }) => [x, z] as const), ...[BLADE, YARD].map((plot) => cornersOf(plot).map(({ x, z }) => [x, z] as const))];

const HEDGE = { x: -22.2, from: 822.5, count: 10, spacing: 1.75, height: 2.5 } as const;
const shrub = (x: number, z: number, height: number) => ({ x, z, height, crownRadius: height * 0.45, species: "shrub" as const });
export const universityServicesPlants = [shrub(-23.2, 781.8, 3), shrub(-20.6, 814, 1.2), shrub(-20.6, 796, 1.2), ...Array.from({ length: HEDGE.count }, (_, index) => shrub(HEDGE.x, HEDGE.from + index * HEDGE.spacing, HEDGE.height))];

type Column = Readonly<{ x: number; width: number; hasLow: boolean }>;
const MODULE = 3.74;
const FIRST = 6.1;
const longColumns = (fromEast: (offset: number) => number, hasLow: boolean): readonly Column[] => Array.from({ length: 7 }, (_, index) => ({ x: fromEast(FIRST + index * MODULE), width: 2.75, hasLow }));
const EAST_OFFSETS = [4.95, 8.55, 12.15, 15.75] as const;

export function buildUniversityServices(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>(new Set(["redBrick"]));
  const length = MAIN.east - MAIN.west;
  addBrickRun(kit, NORTH_BRICK, { 1: longColumns((offset) => offset, true) });
  addBrickRun(kit, SOUTH_BRICK, { 2: longColumns((offset) => length - offset, false) });
  const half = EAST.middle - EAST.north;
  addBrickRun(kit, NORTH_EAST, { 1: EAST_OFFSETS.map((offset, index) => ({ x: offset - EAST.notch, width: 2.6, hasLow: index >= 2 })) });
  addBrickRun(kit, SOUTH_EAST, { 1: EAST_OFFSETS.map((offset) => ({ x: half - offset, width: 2.6, hasLow: false })) });
  addStoneRun(kit, NORTH_RUN, STONE_WINDOWS[0].length);
  addStoneRun(kit, SOUTH_RUN, STONE_WINDOWS[1].length);
  addPlane(kit, { outline: OUTLINE, height: LEVEL.roof, material: "darkRoof", facing: "up" });
  addCornerGlass(kit);
  addEastEntrance(kit);
  addBench(kit, { x: -20.9, z: 806.6, ground: -13.73, turn: -Math.PI / 2 });
  addBench(kit, { x: -18.6, z: 808.3, ground: -13.77, turn: Math.PI, wide: 0.7 });
  addLitterBin(kit, { x: -20.4, z: 802.2, ground: -13.71 });
  addWestEntrance(kit);
  addPenthouse(kit);
  addYard(kit);
  addSouthOpenings(kit);
  return kit.build();
}

const segmentsOf = (path: readonly PlanPoint[]): readonly FacadeFrame[] => path.slice(1).map((to, index) => facadeFrame(requirePresent(path[index], "wall corner"), to));

function addTop(kit: Kit, path: readonly PlanPoint[], { top, wall, coping }: Readonly<{ top: number; wall: FacadeMaterial; coping: FacadeMaterial }>): void {
  const [thick, high, out] = [0.45, 0.16, 0.06];
  kit.add(wall, sweepGeometry({ path, closed: false, profile: [{ out: -thick, y: top }, { out: -thick, y: LEVEL.roof }] }));
  kit.add(coping, sweepGeometry({ path, closed: false, profile: [{ out: 0, y: top - high }, { out, y: top - high }, { out, y: top }, { out: -thick - out, y: top }, { out: -thick - out, y: top - high }] }));
}

function addPanes(kit: Kit, frame: FacadeFrame, { wall, top, windows }: Readonly<{ wall: FacadeMaterial; top: number; windows: readonly Readonly<{ x: number; bottom: number; width: number; height: number }>[] }>): void {
  addWindowedWall(kit, frame, { foot: LEVEL.foot, top, wall, trim: wall, frameMaterial: FRAME, windows: windows.map((opening) => ({ opening, panes: [2, 1] })) });
  for (const { x, bottom, width, height } of windows) addBox(kit, frame, FRAME, { x, bottom: bottom + height * 0.68, top: bottom + height * 0.68 + 0.06, width, back: -0.28, front: -0.2 });
}

function addBrickRun(kit: Kit, path: readonly PlanPoint[], columnsAt: Readonly<Record<number, readonly Column[]>>): void {
  segmentsOf(path).forEach((frame, index) => {
    const windows = (columnsAt[index] ?? []).flatMap(({ x, width, hasLow }) => [...UPPER_SILLS, ...(hasLow ? [LOW_SILL] : [])].map((bottom) => ({ x, bottom, width, height: HIGH })));
    addPanes(kit, frame, { wall: BRICK, top: LEVEL.brick, windows });
    const across = { x: frame.width / 2, width: frame.width, back: 0 };
    for (const sill of UPPER_SILLS) addBox(kit, frame, BELT, { ...across, bottom: sill - 0.25, top: sill + 0.01, front: 0.15 });
    addBox(kit, frame, BASE, { ...across, bottom: LEVEL.foot, top: LEVEL.base, front: 0.14 });
  });
  addTop(kit, path, { top: LEVEL.brick, wall: BRICK, coping: BELT });
}

function addStoneRun(kit: Kit, path: readonly PlanPoint[], windowCount: number): void {
  const frames = segmentsOf(path);
  const firstFacet = path === NORTH_RUN ? 1 : 2;
  frames.forEach((frame, index) => {
    const isFacet = index >= firstFacet && index < firstFacet + windowCount;
    const x = isFacet ? windowSpotOf(path, index) : 0;
    const windows = isFacet ? [...UPPER_SILLS.map((bottom) => ({ x, bottom, width: 2.55, height: HIGH })), { x, bottom: WEST_LOW.sill, width: 2.55, height: WEST_LOW.high }] : [];
    addPanes(kit, frame, { wall: STONE, top: LEVEL.stone, windows });
    const across = { x: frame.width / 2, width: frame.width, back: 0, front: 0.05 };
    for (const sill of UPPER_SILLS) {
      addBox(kit, frame, BASE, { ...across, bottom: sill + HIGH + 0.2, top: sill + HIGH + 0.45 });
      addBox(kit, frame, STONE, { ...across, bottom: sill - 0.2, top: sill + 0.01, front: 0.15 });
    }
    addBox(kit, frame, BASE, { ...across, bottom: LEVEL.foot, top: WEST_LOW.sill, front: 0.08 });
  });
  addTop(kit, path, { top: LEVEL.stone, wall: STONE, coping: STONE });
}

function windowSpotOf(path: readonly PlanPoint[], index: number): number {
  const [from, to] = [requirePresent(path[index], "facet start"), requirePresent(path[index + 1], "facet end")];
  const window = requirePresent(STONE_WINDOWS.flat().find((z) => z < from.z && z > to.z), "window of the facet");
  return ((window - to.z) / (from.z - to.z)) * Math.hypot(from.x - to.x, from.z - to.z);
}

type GlassBay = Readonly<{ frame: FacadeFrame; columns: number; shades: readonly number[] }>;
const SHADES = [-1.65, -6.05, -10.35] as const;

function addGlassBay(kit: Kit, { frame, columns, shades }: GlassBay): void {
  const width = { left: 0, right: frame.width };
  addCurtain(kit, frame, { ...width, bottom: LEVEL.foot, top: LEVEL.glass, columns, rows: 9, frameMaterial: FRAME });
  addBox(kit, frame, METAL, { x: frame.width / 2, bottom: LEVEL.glass - 0.3, top: LEVEL.glass, width: frame.width, back: -0.4, front: 0.2 });
  for (const level of shades) {
    addBox(kit, frame, METAL, { x: frame.width / 2, bottom: level - 0.35, top: level, width: frame.width, back: 0.05, front: 0.14 });
    addSunshade(kit, frame, { ...width, level, reach: 0.95, material: METAL });
  }
}

function addCornerGlass(kit: Kit): void {
  const [west, east] = [STONE_ENDS.returnX, MAIN.west];
  addGlassBay(kit, { frame: facadeFrame({ x: west, z: GLASS.north }, { x: east, z: GLASS.north }), columns: 4, shades: SHADES });
  addGlassBay(kit, { frame: facadeFrame({ x: east, z: GLASS.south }, { x: west, z: GLASS.south }), columns: 4, shades: SHADES });
  addGlassBay(kit, { frame: facadeFrame({ x: GLASS.east, z: GLASS.eastNorth }, { x: GLASS.east, z: EAST.north }), columns: 4, shades: SHADES });
  addGlassBay(kit, { frame: facadeFrame({ x: GLASS.east, z: EAST.south }, { x: GLASS.east, z: GLASS.eastSouth }), columns: 4, shades: SHADES });
}

const CANOPY = { bottom: -10.85, top: -10.35 } as const;

function addEastEntrance(kit: Kit): void {
  const frame = facadeFrame({ x: EAST.notchX, z: NOTCH[0] }, { x: EAST.notchX, z: NOTCH[1] });
  const middle = frame.width / 2;
  addCurtain(kit, frame, { left: 0, right: frame.width, bottom: LEVEL.foot, top: LEVEL.brick, columns: 2, rows: 9, frameMaterial: FRAME });
  addGlassDoors(kit, frame, { x: middle, floor: LEVEL.ground, frameMaterial: FRAME });
  addBox(kit, frame, BELT, { x: middle, bottom: CANOPY.top - 0.12, top: CANOPY.top, width: frame.width + 0.5, back: EAST.x - EAST.notchX + 0.2, front: 2.4 });
  addBox(kit, frame, BELT, { x: middle, bottom: CANOPY.top - 0.12, top: CANOPY.top, width: frame.width, back: 0.05, front: 1.4 });
  addBox(kit, frame, BELT, { x: middle, bottom: CANOPY.bottom, top: CANOPY.top, width: frame.width + 0.5, back: 2.4, front: 2.48 });
}

function addWestEntrance(kit: Kit): void {
  const frame = facadeFrame({ x: GLASS.west, z: CENTER_GLASS.south }, { x: GLASS.west, z: CENTER_GLASS.north });
  addGlassBay(kit, { frame, columns: 7, shades: SHADES.slice(0, 1) });
  addGlassDoors(kit, frame, { x: 802.8 - CENTER_GLASS.north, floor: LEVEL.ground, frameMaterial: FRAME });
  addBox(kit, frame, BELT, { x: frame.width / 2, bottom: -10.6, top: -10.35, width: frame.width, back: 0.05, front: 3.4 });
  for (const side of ["north", "west", "south", "east"] as const) {
    const wall = frameOf(BLADE, side);
    const across = { x: wall.width / 2, width: wall.width, back: 0 };
    addWindowedWall(kit, wall, { foot: LEVEL.foot, top: 1.45, windows: [], wall: BRICK, trim: BRICK });
    for (const sill of UPPER_SILLS) addBox(kit, wall, BELT, { ...across, bottom: sill - 0.25, top: sill, front: 0.05 });
    addBox(kit, wall, BASE, { ...across, bottom: LEVEL.foot, top: LEVEL.base, front: 0.1 });
    addBox(kit, wall, BELT, { ...across, bottom: 1.3, top: 1.46, back: -0.65, front: 0.06 });
  }
}

const ROOF_CURVE: readonly Slope[] = [
  { at: { x: -31.5, z: 0 }, height: 4.1, rise: { x: 0.05, z: 0 } },
  { at: { x: -28.5, z: 0 }, height: 3.95, rise: { x: -0.1, z: 0 } },
  { at: { x: -25.5, z: 0 }, height: 3.5, rise: { x: -0.2, z: 0 } },
  { at: { x: -23.5, z: 0 }, height: 3, rise: { x: -0.32, z: 0 } },
];
const PIT = { north: 813.3, south: 818.9 } as const;
const PENTHOUSE: readonly Plot[] = [
  { x: [-35, -22.7], z: [EAST.north, NOTCH[0]] },
  { x: [-35, EAST.notchX - 0.1], z: NOTCH },
  { x: [-35, -22.7], z: [NOTCH[1], PIT.north] },
  { x: [-35, -34], z: [PIT.north, PIT.south] },
  { x: [-24.4, -22.7], z: [PIT.north, PIT.south] },
  { x: [-35, -22.7], z: [PIT.south, EAST.south] },
];
const ROOF_BOXES: readonly Readonly<{ plot: Plot; top: number }>[] = [
  { plot: { x: [-31, -24.8], z: [815, 818] }, top: 1.85 },
  { plot: { x: [-33.6, -32], z: [813.6, 816.6] }, top: 1 },
  { plot: { x: [-46, -44], z: [797, 800] }, top: 1 },
];

function addPenthouse(kit: Kit): void {
  for (const plot of PENTHOUSE) addSlantedBlock(kit, { outline: cornersOf(plot), foot: LEVEL.roof, slopes: ROOF_CURVE, wall: "charcoalTile", roof: "verdigrisSteel" });
  for (const { plot, top } of ROOF_BOXES) addSlantedBlock(kit, { outline: cornersOf(plot), foot: LEVEL.roof, slopes: [{ at: { x: 0, z: 0 }, height: top, rise: { x: 0, z: 0 } }], wall: "lightMetal", roof: "lightMetal" });
}

type Span = readonly [left: number, right: number];
const YARD_TOP = -10.85;
const YARD_GATES: readonly Readonly<{ span: Span; leaves: number }>[] = [{ span: [5.7, 7.6], leaves: 1 }, { span: [8.7, 16], leaves: 2 }];
const YARD_WALL = 0.35;

function addYard(kit: Kit): void {
  for (const side of ["north", "west", "south", "east"] as const) {
    const frame = frameOf(YARD, side);
    const spans: readonly Span[] = side === "south" ? [[0, 5.7], [7.6, 8.7], [16, frame.width]] : [[0, frame.width]];
    for (const [left, right] of spans) {
      const across = { x: (left + right) / 2, width: right - left };
      addBox(kit, frame, BRICK, { ...across, bottom: LEVEL.foot, top: YARD_TOP - 0.16, back: -YARD_WALL, front: 0 });
      addBox(kit, frame, BASE, { ...across, bottom: LEVEL.foot, top: LEVEL.base, back: 0, front: 0.12 });
      addBox(kit, frame, BELT, { ...across, bottom: YARD_TOP - 0.16, top: YARD_TOP, back: -YARD_WALL - 0.05, front: 0.06 });
    }
  }
  const frame = frameOf(YARD, "south");
  for (const { span: [left, right], leaves } of YARD_GATES) for (let leaf = 0; leaf < leaves; leaf++) {
    const width = (right - left) / leaves;
    const x = left + width * (leaf + 0.5);
    addBox(kit, frame, FRAME, { x, bottom: LEVEL.ground + 0.1, top: YARD_TOP - 0.1, width: width - 0.3, back: -0.2, front: -0.12 });
    for (const side of [-1, 1]) addBox(kit, frame, BELT, { x: x + (side * (width - 0.15)) / 2, bottom: LEVEL.foot, top: YARD_TOP, width: 0.15, back: -0.25, front: -0.05 });
  }
}

function addSouthOpenings(kit: Kit): void {
  const main = facadeFrame({ x: MAIN.east, z: SOUTH }, { x: MAIN.west, z: SOUTH });
  const corner = facadeFrame({ x: EAST.x, z: EAST.south }, { x: GLASS.east, z: EAST.south });
  const spots = [[main, main.width - 11.3, 2.5], [main, main.width - 6, 1.4], [corner, 1.9, 1.9]] as const;
  for (const [frame, x, width] of spots) addBox(kit, frame, "door", { x, bottom: LEVEL.foot, top: -10.7, width, back: 0, front: 0.17 });
  addBox(kit, corner, "castStone", { x: 1.9, bottom: -10.35, top: -10.1, width: 0.3, back: 0, front: 0.25 });
}
