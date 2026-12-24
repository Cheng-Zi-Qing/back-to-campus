import type { BufferGeometry } from "three";
import { addWall } from "../../../src/architecture/curvedBands";
import { addBox, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, quadsGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addStrut } from "../../../src/architecture/strut";
import type { Ring } from "../../../src/world/rings";

export const BIOLOGY_SKYWALK_ID = 825178218;

const SEAM = 253.6;
const LOW = { west: SEAM, east: 267, north: [-33.65, -33.65], south: [-29.75, -29.75], bottom: 1.75 } as const;
const HIGH = { west: 237.3, east: SEAM, north: [-33.9, -34.75], south: [-30.9, -29.3], bottom: 1.62 } as const;
type Section = Readonly<{ west: number; east: number; north: readonly [number, number]; south: readonly [number, number]; bottom: number }>;

const ARCH = { crown: 6.15, fall: 1.15, flat: 255.5 } as const;
const SHED = { low: 6, high: 9.4, foot: 240 } as const;
const lowRoof = (x: number): number => ARCH.crown - ARCH.fall * Math.max(0, (x - ARCH.flat) / (LOW.east - ARCH.flat)) ** 1.6;
const highRoof = (x: number): number => SHED.low + (SHED.high - SHED.low) * Math.min(1, Math.max(0, (x - SHED.foot) / (SEAM - SHED.foot))) ** 0.8;

const LEGS: Plot = { x: [242.2, 243], z: [-34, -30.6] };
const LEG = { half: 0.4, foot: -2.75, head: 1.2, bar: 0.09, braces: 6 } as const;
const legPlots: readonly Plot[] = LEGS.z.map((z) => ({ x: [LEGS.x[0], LEGS.x[0] + 2 * LEG.half], z: [z - LEG.half, z + LEG.half] }));

export const biologySkywalkWalls: readonly Ring[] = legPlots.map((plot) => cornersOf(plot).map(({ x, z }) => [x, z] as const));

export function buildBiologySkywalk(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addShell(kit, LOW, { roofOf: lowRoof, sheet: "sageSheet" });
  addShell(kit, HIGH, { roofOf: highRoof, sheet: "spruceSheet" });
  for (const side of ["north", "south"] as const) {
    addLowTruss(kit, sideOf(LOW, side));
    addHighTruss(kit, sideOf(HIGH, side));
  }
  addSeamWall(kit);
  addLegs(kit);
  return kit.build();
}

type Shell = Readonly<{ roofOf: (x: number) => number; sheet: FacadeMaterial }>;
const SLICES = 12;
const between = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share;

function addShell(kit: Kit, section: Section, { roofOf, sheet }: Shell): void {
  const spots = Array.from({ length: SLICES + 1 }, (_, index) => index / SLICES).map((share) => ({ x: between([section.west, section.east], share), north: between(section.north, share), south: between(section.south, share) }));
  const outline: PlanPoint[] = [...spots.map(({ x, north }) => ({ x, z: north })), ...spots.toReversed().map(({ x, south }) => ({ x, z: south }))];
  addWall(kit, { path: outline, closed: true, bottom: section.bottom, top: ({ x }) => roofOf(x), material: sheet });
  for (const [index, spot] of spots.slice(0, -1).entries()) {
    const next = spots[index + 1] ?? spot;
    kit.add("lightMetal", quadsGeometry([[[spot.x, roofOf(spot.x), spot.south], [next.x, roofOf(next.x), next.south], [next.x, roofOf(next.x), next.north], [spot.x, roofOf(spot.x), spot.north]]]));
    kit.add("sageSteel", quadsGeometry([[[spot.x, section.bottom, spot.north], [next.x, section.bottom, next.north], [next.x, section.bottom, next.south], [spot.x, section.bottom, spot.south]]]));
  }
}

type SideFace = Readonly<{ frame: FacadeFrame; at: (fromSeamOrPier: number) => number; xOf: (along: number) => number }>;

function sideOf({ west, east, north, south }: Section, side: "north" | "south"): SideFace {
  const isNorth = side === "north";
  const [ends, reach] = [isNorth ? north : south, east - west];
  const [atWest, atEast] = [{ x: west, z: ends[0] }, { x: east, z: ends[1] }];
  const frame = isNorth ? facadeFrame(atWest, atEast) : facadeFrame(atEast, atWest);
  const stretch = frame.width / reach;
  return { frame, at: (fromEast) => (isNorth ? fromEast : reach - fromEast) * stretch, xOf: (fromEast) => east - fromEast };
}

const RIB = { spacing: 0.3, wide: 0.07, out: 0.03 } as const;
const BEAM = { thick: 0.26, back: 0, front: 0.2 } as const;
type TrussBay = Readonly<{ from: number; to: number; apex: number }>;
type Pane = Readonly<{ middle: number; width: number; bottom: number; top: number; glass: FacadeMaterial; columns: number; rows: number }>;

function addTruss(kit: Kit, { frame, at }: SideFace, { bays, bottom, headOf }: Readonly<{ bays: readonly TrussBay[]; bottom: number; headOf: (fromEast: number) => number }>): void {
  const strut = (from: readonly [number, number], to: readonly [number, number]): void => addStrut(kit, frame, "sageSteel", { ...BEAM, from: [at(from[0]), from[1]], to: [at(to[0]), to[1]] });
  for (const { from, to, apex } of bays) {
    strut([from, bottom + 0.2], [apex, headOf(apex) - 0.1]);
    strut([apex, headOf(apex) - 0.1], [to, bottom + 0.2]);
    const middle = (from + to) / 2;
    strut([from, headOf(from)], [middle, headOf(middle)]);
    strut([middle, headOf(middle)], [to, headOf(to)]);
    strut([from, bottom + 0.12], [to, bottom + 0.12]);
  }
}

function addPane(kit: Kit, { frame, at }: SideFace, { middle, width, bottom, top, glass, columns, rows }: Pane): void {
  const x = at(middle);
  addBox(kit, frame, glass, { x, bottom, top, width, back: 0, front: 0.06 });
  for (let column = 0; column <= columns; column++) addBox(kit, frame, "sageSteel", { x: x - width / 2 + (width * column) / columns, bottom, top, width: 0.035, back: 0.06, front: 0.09 });
  for (let row = 0; row <= rows; row++) addBox(kit, frame, "sageSteel", { x, bottom: bottom + ((top - bottom) * row) / rows - 0.018, top: bottom + ((top - bottom) * row) / rows + 0.018, width, back: 0.06, front: 0.09 });
}

function addRibs(kit: Kit, { frame, at, xOf }: SideFace, { reach, bottom, roofOf, sheet }: Shell & Readonly<{ reach: number; bottom: number }>): void {
  for (let run = RIB.spacing / 2; run < reach; run += RIB.spacing) addBox(kit, frame, sheet, { x: at(run), bottom, top: roofOf(xOf(run)) - 0.05, width: RIB.wide, back: 0, front: RIB.out });
}

const LOW_BAYS: readonly TrussBay[] = [{ from: 0.2, to: 4.6, apex: 2.4 }, { from: 4.6, to: 8.95, apex: 6.45 }, { from: 8.95, to: 13.3, apex: 11 }];
const BLUE_PANES = [{ middle: 2.4, top: 4.15 }, { middle: 6.85, top: 4.75 }, { middle: 11.2, top: 5 }] as const;

function addLowTruss(kit: Kit, side: SideFace): void {
  addRibs(kit, side, { reach: LOW.east - LOW.west, bottom: LOW.bottom, roofOf: lowRoof, sheet: "sageSheet" });
  for (const { middle, top } of BLUE_PANES) addPane(kit, side, { middle, top, bottom: 2.25, width: 2.05, glass: "skyBlueGlass", columns: 4, rows: 4 });
  addTruss(kit, side, { bays: LOW_BAYS, bottom: LOW.bottom, headOf: (fromEast) => lowRoof(side.xOf(fromEast)) - 0.15 });
}

const HIGH_BAYS: readonly TrussBay[] = [{ from: 0.2, to: 5.45, apex: 2.5 }, { from: 5.45, to: 11, apex: 8.25 }, { from: 11, to: 16.1, apex: 13.3 }];
const MID_BEAM = { atSeam: 6.05, fall: 0.03 } as const;
const PEAK = { out: 1.6, height: 9.75 } as const;
const HIGH_PANES: readonly Pane[] = [
  { middle: 2.75, width: 2.65, bottom: 2.3, top: 5.25, glass: "amberGlass", columns: 5, rows: 5 },
  { middle: 8.1, width: 2.4, bottom: 2.3, top: 4.98, glass: "amberGlass", columns: 5, rows: 5 },
  { middle: 13.2, width: 2, bottom: 2.3, top: 4.55, glass: "amberGlass", columns: 4, rows: 4 },
  { middle: 2.7, width: 2.65, bottom: 6.4, top: 8.45, glass: "wineGlass", columns: 6, rows: 4 },
  { middle: 8.1, width: 2.4, bottom: 6.1, top: 7.35, glass: "wineGlass", columns: 6, rows: 2 },
];

function addHighTruss(kit: Kit, side: SideFace): void {
  const { frame, at, xOf } = side;
  addRibs(kit, side, { reach: HIGH.east - HIGH.west, bottom: HIGH.bottom, roofOf: highRoof, sheet: "spruceSheet" });
  for (const pane of HIGH_PANES) addPane(kit, side, pane);
  addTruss(kit, side, { bays: HIGH_BAYS, bottom: HIGH.bottom, headOf: (fromEast) => MID_BEAM.atSeam - MID_BEAM.fall * fromEast });
  const strut = (from: readonly [number, number], to: readonly [number, number]): void => addStrut(kit, frame, "sageSteel", { ...BEAM, thick: 0.32, from: [at(from[0]), from[1]], to: [at(to[0]), to[1]] });
  strut([0.15, HIGH.bottom], [0.15, MID_BEAM.atSeam + 0.3]);
  strut([0.15, MID_BEAM.atSeam], [-PEAK.out, PEAK.height]);
  const stops = [0, 3, 6, 9, 12, 14.5, 16.2];
  strut([-PEAK.out, PEAK.height], [0, highRoof(SEAM)]);
  for (const [index, stop] of stops.slice(0, -1).entries()) strut([stop, highRoof(xOf(stop))], [stops[index + 1] ?? stop, highRoof(xOf(stops[index + 1] ?? stop))]);
}

function addSeamWall(kit: Kit): void {
  const seam = facadeFrame({ x: SEAM, z: HIGH.north[1] }, { x: SEAM, z: HIGH.south[1] });
  const side: SideFace = { frame: seam, at: (along) => along, xOf: () => SEAM };
  for (let run = RIB.spacing / 2; run < seam.width; run += RIB.spacing) addBox(kit, seam, "spruceSheet", { x: run, bottom: lowRoof(SEAM), top: SHED.high - 0.05, width: RIB.wide, back: 0, front: RIB.out });
  addPane(kit, side, { middle: seam.width / 2, width: 2.2, bottom: 6.7, top: 8.4, glass: "wineGlass", columns: 4, rows: 3 });
}

const BRACKET = { reach: 3.4, drop: 2.6, steps: 7, rim: 0.12 } as const;

function addLegs(kit: Kit): void {
  for (const plot of legPlots) {
    const footing: Plot = { x: [plot.x[0] - 0.15, plot.x[1] + 0.15], z: [plot.z[0] - 0.15, plot.z[1] + 0.15] };
    addBox(kit, frameOf(footing, "south"), "formedConcrete", { x: 0.55, bottom: -5, top: LEG.foot, width: 1.1, back: -1.1, front: 0 });
    for (const side of ["north", "east", "south", "west"] as const) addLatticeFace(kit, frameOf(plot, side));
    for (const side of ["north", "south"] as const) for (const direction of [-1, 1] as const) addBracket(kit, frameOf(plot, side), direction);
  }
}

function addLatticeFace(kit: Kit, frame: FacadeFrame): void {
  const [left, right, rise] = [LEG.bar / 2, frame.width - LEG.bar / 2, (LEG.head - LEG.foot) / LEG.braces];
  const bar = { back: -LEG.bar, front: 0 };
  for (const x of [left, right]) addBox(kit, frame, "sageSteel", { x, bottom: LEG.foot, top: LEG.head + 0.1, width: LEG.bar, ...bar });
  for (let brace = 0; brace < LEG.braces; brace++) {
    const [low, high] = [LEG.foot + brace * rise, LEG.foot + (brace + 1) * rise];
    addStrut(kit, frame, "sageSteel", { from: [left, low], to: [right, high], thick: 0.05, ...bar });
    addStrut(kit, frame, "sageSteel", { from: [right, low], to: [left, high], thick: 0.05, ...bar });
  }
}

function addBracket(kit: Kit, frame: FacadeFrame, direction: -1 | 1): void {
  const start = direction === 1 ? frame.width : 0;
  const rim = Array.from({ length: BRACKET.steps + 1 }, (_, step) => {
    const angle = (step / BRACKET.steps) * (Math.PI / 2);
    return [start + direction * BRACKET.reach * (1 - Math.cos(angle)), LEG.head - BRACKET.drop * (1 - Math.sin(angle))] as const;
  });
  const bar = { back: -0.12, front: 0 };
  addStrut(kit, frame, "sageSteel", { from: [start, LEG.head], to: [start + direction * BRACKET.reach, LEG.head], thick: BRACKET.rim, ...bar });
  for (const [step, point] of rim.slice(0, -1).entries()) {
    const next = rim[step + 1] ?? point;
    addStrut(kit, frame, "sageSteel", { from: point, to: next, thick: BRACKET.rim, ...bar });
    if (step === 0) continue;
    addStrut(kit, frame, "sageSteel", { from: point, to: [point[0], LEG.head], thick: 0.05, ...bar });
    addStrut(kit, frame, "sageSteel", { from: point, to: [next[0], LEG.head], thick: 0.05, ...bar });
  }
}
