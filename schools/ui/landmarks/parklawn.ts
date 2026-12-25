import type { BufferGeometry } from "three";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame, Opening } from "../../../src/architecture/parts";
import { addHippedQuad } from "../../../src/architecture/pitchedRoof";
import { addStepRail } from "../../../src/architecture/stepRail";
import { addWindowCooler } from "../../../src/architecture/windowCooler";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

export const PARKLAWN_ID = 100165511;
type Kind = "single" | "triple" | "pair" | "block";
type Cooler = "left" | "right" | "none";
type Column = Readonly<{ x: number; width: number; kind: Kind; cooler: Cooler }>;
type LongSide = "east" | "west";

const HALL: Plot = { x: [-381.6, -365.9], z: [-1088.4, -1027.3] };
const LENGTH = HALL.z[1] - HALL.z[0];
const LEVEL = { foot: 0.2, cornice: 12.95, eaves: 13.55 } as const;
const ROOF = { out: 0.7, pitch: 0.252 } as const;
const UPPER_SILLS = [11.1, 8.13, 5.15] as const;
const HIGH = 1.5;
const LOW = { sill: 2.25, high: 1.4, short: 2.95, shortHigh: 0.95 } as const;
const WIDE: Readonly<Record<Kind, number>> = { single: 1, triple: 3.05, pair: 1.9, block: 0.8 };
const PANES: Readonly<Record<Kind, readonly [number, number]>> = { single: [1, 2], triple: [3, 2], pair: [2, 1], block: [1, 1] };
const BRICK: FacadeMaterial = "redBrick";
const STONE: FacadeMaterial = "precast";
const FRAME: FacadeMaterial = "paleMetal";

const columnOf = (x: number, kind: Kind, cooler: Cooler = "none"): Column => ({ x, kind, cooler, width: WIDE[kind] });
const OTHER: Readonly<Record<Cooler, Cooler>> = { left: "right", right: "left", none: "none" };
const mirrored = (half: readonly Column[]): readonly Column[] => [...half, ...half.map((column) => ({ ...column, x: LENGTH - column.x, cooler: OTHER[column.cooler] }))];

export const PARKLAWN_WINDOWS: Readonly<Record<LongSide, readonly Column[]>> = {
  east: mirrored([columnOf(0.95, "single"), columnOf(4.4, "triple", "left"), columnOf(8.7, "triple", "right"), columnOf(12.55, "single"), columnOf(17.6, "triple", "right"), columnOf(25.4, "triple", "left"), columnOf(28.9, "single")]),
  west: mirrored([columnOf(1.35, "single"), columnOf(4.8, "triple", "right"), columnOf(12.25, "triple", "left"), columnOf(16.8, "single"), columnOf(20.7, "triple", "left"), columnOf(24.6, "triple", "right"), columnOf(28.8, "single")]),
};
export const PARKLAWN_ENTRANCES: Readonly<Record<LongSide, readonly number[]>> = { east: [21.9, LENGTH - 21.9], west: [8.2, LENGTH - 8.2] };
const ENTRANCE_FLOORS: Readonly<Record<LongSide, readonly number[]>> = { east: [2.02, 2.1], west: [2.85, 2.2] };
const END_COLUMNS: Readonly<Record<"north" | "south", readonly Column[]>> = {
  south: [columnOf(2, "single"), columnOf(6.1, "block"), columnOf(9.95, "block"), columnOf(13.7, "single")],
  north: [columnOf(2, "single"), columnOf(6.3, "block"), columnOf(9.6, "block"), columnOf(13.7, "single")],
};

type LowWindow = Readonly<{ x: number; kind: Kind; isShort: boolean }>;
const lowOf = (kind: Kind, isShort: boolean, spots: readonly number[]): readonly LowWindow[] => spots.map((x) => ({ x, kind, isShort }));
const LOW_WINDOWS: Readonly<Record<Side, readonly LowWindow[]>> = {
  east: [...lowOf("single", false, [0.95, 48.55]), ...lowOf("triple", false, [4.4, 8.7, 17.6, 52.4]), ...lowOf("pair", true, [25.4, 28.9, 32.2, 35.7]), ...lowOf("triple", true, [43.5, 56.7])],
  west: [...lowOf("single", true, [16.8, 28.8, 32.3, 44.3]), ...lowOf("triple", false, [56.3])],
  south: [...lowOf("single", false, [2, 13.7]), ...lowOf("block", false, [6.1, 9.95])],
  north: lowOf("single", true, [13.7]),
};

export const parklawnWalls: readonly Ring[] = [ringOf(HALL)];

export function buildParklawn(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const side of ["east", "west"] as const) {
    addSide(kit, side, PARKLAWN_WINDOWS[side]);
    PARKLAWN_ENTRANCES[side].forEach((x, index) => addEntrance(kit, frameOf(HALL, side), { x, floor: ENTRANCE_FLOORS[side][index] ?? 0, door: side === "east" ? "door" : "sageSteel" }));
  }
  for (const side of ["north", "south"] as const) addSide(kit, side, END_COLUMNS[side]);
  addRoof(kit);
  addTransformer(kit);
  for (const x of PARKLAWN_ENTRANCES.east) addStreetSteps(kit, x);
  return kit.build();
}

function addSide(kit: Kit, side: Side, columns: readonly Column[]): void {
  const frame = frameOf(HALL, side);
  const upper = columns.flatMap(({ x, width, kind }) => UPPER_SILLS.map((bottom) => ({ kind, opening: { x, bottom, width, height: HIGH } })));
  const low = LOW_WINDOWS[side].map(({ x, kind, isShort }) => ({ kind, opening: { x, bottom: isShort ? LOW.short : LOW.sill, width: WIDE[kind], height: isShort ? LOW.shortHigh : LOW.high } }));
  const all = [...upper, ...low];
  const clear = all.filter(({ kind }) => kind !== "block");
  addWindowedWall(kit, frame, { foot: LEVEL.foot, top: LEVEL.cornice, wall: BRICK, trim: BRICK, frameMaterial: FRAME, windows: clear.map(({ kind, opening }) => ({ opening, panes: PANES[kind] })) });
  for (const { opening } of all) addSill(kit, frame, opening);
  for (const { kind, opening: { x, bottom, width, height } } of all) if (kind === "block") addBox(kit, frame, "glassBlock", { x, bottom, top: bottom + height, width, back: -0.1, front: 0.015 });
  for (const { x, cooler } of columns) for (const sill of cooler === "none" ? [] : UPPER_SILLS) {
    const aside = cooler === "left" ? -1 : 1;
    addWindowCooler(kit, frame, { x: x + aside, sill, panel: 0.85, frameMaterial: FRAME });
    addBox(kit, frame, FRAME, { x: x - aside * 0.15, bottom: sill - 0.5, top: sill - 0.22, width: 0.36, back: 0, front: 0.1 });
  }
}

const addSill = (kit: Kit, frame: FacadeFrame, { x, bottom, width }: Opening): void =>
  addBox(kit, frame, STONE, { x, bottom: bottom - 0.21, top: bottom + 0.01, width: width + 0.36, back: 0, front: 0.15 });

const STRIP = { half: 1, front: 0.1, light: 1.1, head: 2.35, portal: 1.2, portalFront: 0.24, door: 0.5 } as const;

function addEntrance(kit: Kit, frame: FacadeFrame, { x, floor, door }: Readonly<{ x: number; floor: number; door: FacadeMaterial }>): void {
  const { half, front, light, head, portal, portalFront } = STRIP;
  addBox(kit, frame, STONE, { x, bottom: floor + head, top: LEVEL.cornice, width: 2 * half, back: 0, front });
  for (const bottom of UPPER_SILLS) {
    addBox(kit, frame, FRAME, { x, bottom: bottom - 0.05, top: bottom + HIGH + 0.05, width: light + 0.14, back: front, front: front + 0.03 });
    for (const [from, to] of [[0, 0.48], [0.52, 1]] as const) addBox(kit, frame, "glass", { x, bottom: bottom + from * HIGH, top: bottom + to * HIGH, width: light, back: front, front: front + 0.045 });
  }
  for (const [lower, upper] of [[UPPER_SILLS[1], UPPER_SILLS[0]], [UPPER_SILLS[2], UPPER_SILLS[1]]] as const) addBox(kit, frame, STONE, { x, bottom: lower + HIGH + 0.25, top: upper - 0.25, width: light, back: front, front: front + 0.04 });
  for (const side of [-1, 1]) addBox(kit, frame, STONE, { x: x + side * (STRIP.door + portal) / 2, bottom: LEVEL.foot, top: floor + head, width: portal - STRIP.door, back: 0, front: portalFront });
  addBox(kit, frame, STONE, { x, bottom: floor + 2.1, top: floor + head, width: 2 * portal, back: 0, front: portalFront });
  addBox(kit, frame, STONE, { x, bottom: floor + head, top: floor + head + 0.14, width: 2 * portal + 0.16, back: 0, front: portalFront + 0.1 });
  addBox(kit, frame, door, { x, bottom: floor, top: floor + 2.1, width: 2 * STRIP.door, back: 0, front: 0.08 });
  addBox(kit, frame, "glass", { x: x + 0.22, bottom: floor + 1.15, top: floor + 1.8, width: 0.12, back: 0, front: 0.1 });
  addBox(kit, frame, "bronze", { x: x - 0.86, bottom: floor + 1.65, top: floor + 2.05, width: 0.16, back: portalFront, front: portalFront + 0.16 });
}

function addRoof(kit: Kit): void {
  const { out, pitch } = ROOF;
  const { cornice, eaves } = LEVEL;
  for (const side of ["north", "east", "south", "west"] as const) {
    const frame = frameOf(HALL, side);
    for (const [bottom, top, front] of [[cornice, cornice + 0.22, 0.3], [cornice + 0.22, cornice + 0.42, 0.5], [cornice + 0.42, eaves, out]] as const) {
      addBox(kit, frame, "castStone", { x: frame.width / 2, bottom, top, width: frame.width + 2 * front, back: 0, front });
    }
  }
  const { x: [west, east], z: [north, south] } = HALL;
  const [northWest, northEast, southEast, southWest] = cornersOf({ x: [west - out, east + out], z: [north - out, south + out] }) as [PlanCorner, PlanCorner, PlanCorner, PlanCorner];
  addHippedQuad(kit, { corners: [northWest, northEast, southEast, southWest], eaves, pitch, material: "lightMetal" });
}
type PlanCorner = ReturnType<typeof cornersOf>[number];

const TRANSFORMER: Plot = { x: [-363.2, -362], z: [-1058.8, -1056.9] };
const shrub = (x: number, z: number, height: number) => ({ x, z, height, crownRadius: height * 0.55, species: "shrub" as const });
const DAYLILIES = [-361, -359.9].flatMap((x) => [-1060.6, -1059.6, -1058.6, -1057.6, -1056.6, -1055.6].map((z) => shrub(x, z, 0.7)));
export const parklawnPlants = [
  ...[-1038.6, -1040.2, -1041.8, -1043.2].map((z) => shrub(-364.7, z, 1.9)),
  ...[-1072.3, -1074, -1075.6].map((z) => shrub(-364.7, z, 1.7)),
  ...[-1051.6, -1052.9, -1061.6, -1062.8, -1064, -1069.2].map((z) => shrub(-364.9, z, 0.7)),
  shrub(-360, -1052.3, 0.8), shrub(-360, -1046.2, 0.8),
  ...DAYLILIES,
];

function addTransformer(kit: Kit): void {
  const frame = frameOf(TRANSFORMER, "east");
  addBox(kit, frame, "darkGreen", { x: frame.width / 2, bottom: 1.4, top: 2.95, width: frame.width, back: TRANSFORMER.x[0] - TRANSFORMER.x[1], front: 0 });
}

const STEPS = { from: 4.2, tread: 0.34, count: 8, rise: 0.15, half: 1.5, top: 1.98 } as const;

function addStreetSteps(kit: Kit, x: number): void {
  const frame = frameOf(HALL, "east");
  const { from, tread, count, rise, half, top } = STEPS;
  for (let step = 0; step < count; step++) addBox(kit, frame, "concrete", { x, bottom: LEVEL.foot, top: top - step * rise, width: 2 * half, back: from + step * tread, front: from + (step + 1) * tread });
  for (const side of [-1, 1]) {
    addStepRail(kit, frame, { x: x + side * half, floor: top, run: [from, from + count * tread], drop: count * rise, high: 0.95, material: "bronze" });
  }
}
