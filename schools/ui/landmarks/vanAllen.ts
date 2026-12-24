import type { BufferGeometry } from "three";
import { Matrix4, SphereGeometry } from "three";
import { addBand, addRoundColumns } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addFramedWindow } from "../../../src/architecture/framedWindow";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addLowBuildings, lowWalls } from "./vanAllenLow";

export const VAN_ALLEN_ID = 116181505;

const FOOT = -7;
const BASE_TOP = 0.3;
const TOP = 23.1;
const JOINTS = [4.2, 7.95, 11.7, 15.4, 19.1] as const;
const FLOORS = [{ sill: 1.4, height: 1.65 }, ...JOINTS.map((joint) => ({ sill: joint + 0.55, height: 1.55 }))];
const SLAB: Plot = { x: [274.5, 354.9], z: [-111, -88.4] };
const EAST_X = 360.8;
const STUB: Plot = { x: [354.9, 364], z: [-107.7, -103.5] };
const point = (x: number, z: number): PlanPoint => ({ x, z });
const OUTLINE: readonly PlanPoint[] = [
  point(SLAB.x[0], SLAB.z[0]), point(SLAB.x[1], SLAB.z[0]), point(SLAB.x[1], STUB.z[0]), point(STUB.x[1], STUB.z[0]),
  point(STUB.x[1], STUB.z[1]), point(EAST_X, STUB.z[1]), point(EAST_X, SLAB.z[1]), point(SLAB.x[0], SLAB.z[1]),
];
const STAIR_TOWERS: readonly Plot[] = [{ x: [284.2, 287.3], z: [-113.1, -111] }, { x: [311, 314], z: [-112.9, -111] }];
const NORTH = frameOf(SLAB, "north");
const SOUTH = facadeFrame(point(EAST_X, SLAB.z[1]), point(SLAB.x[0], SLAB.z[1]));
const WEST = frameOf(SLAB, "west");

const COLUMN_PITCH = 4.55;
const columnsFrom = (first: number, count: number): number[] => Array.from({ length: count }, (_, index) => first + index * COLUMN_PITCH);
const NORTH_COLUMNS = [...columnsFrom(1.3, 6), ...columnsFrom(32.95, 2), ...columnsFrom(45.65, 5), ...columnsFrom(72.4, 2)];
const SOUTH_COLUMNS = [...columnsFrom(1.9, 11), ...columnsFrom(56.3, 7)];
const SOUTH_SLITS = [50.8, 51.7, 52.6];
const SLIT_STRIP = { left: 27.1, right: 30.2, slits: [27.75, 28.65, 29.55] } as const;
const WINDOW_WIDTH = 1.5;

export const vanAllenWalls: readonly Ring[] = [...[OUTLINE, ...STAIR_TOWERS.map(cornersOf)].map((outline) => outline.map(({ x, z }) => [x, z] as const)), ...lowWalls];

export function buildVanAllen(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addFlatTop(kit, { outline: OUTLINE, top: TOP, drop: 0.35, wall: "concrete", trim: "concrete" });
  addPanelSide(kit, NORTH, { columns: NORTH_COLUMNS, slits: SLIT_STRIP.slits, basement: NORTH_COLUMNS.slice(0, 6) });
  addPanelSide(kit, SOUTH, { columns: SOUTH_COLUMNS, slits: SOUTH_SLITS, basement: [] });
  for (const frame of [NORTH, SOUTH, WEST]) addCrown(kit, frame);
  addNorthEntrance(kit);
  addWestEnd(kit);
  addEastEnd(kit);
  STAIR_TOWERS.forEach((plot) => addStairTower(kit, plot));
  addGlassDoors(kit, frameOf({ x: [284.2, 287.3], z: [-113.1, -111] }, "west"), { x: 1.25, floor: -3.4 });
  addRoofGear(kit);
  addLowBuildings(kit);
  return kit.build();
}

type PanelSide = Readonly<{ columns: readonly number[]; slits: readonly number[]; basement: readonly number[] }>;

function addPanelSide(kit: Kit, frame: FacadeFrame, { columns, slits, basement }: PanelSide): void {
  const upper = FLOORS.flatMap(({ sill, height }): WindowSpot[] => [
    ...columns.map((x): WindowSpot => ({ opening: { x, bottom: sill, width: WINDOW_WIDTH, height }, panes: [1, 2] })),
    ...slits.map((x): WindowSpot => ({ opening: { x, bottom: sill, width: 0.5, height }, panes: [1, 1] })),
  ]);
  const pairs = (centers: readonly number[], opening: Readonly<{ bottom: number; height: number }>): WindowSpot[] =>
    centers.flatMap((x) => [-0.72, 0.72].map((aside): WindowSpot => ({ opening: { x: x + aside, width: 0.6, ...opening }, panes: [1, 1] })));
  addWindowedWall(kit, frame, { foot: BASE_TOP, top: TOP, windows: upper, wall: "concrete", trim: "concrete" });
  addWindowedWall(kit, frame, { foot: FOOT, top: BASE_TOP, windows: [...pairs(columns, { bottom: -2.35, height: 1.8 }), ...pairs(basement, { bottom: -4.75, height: 0.5 })], wall: "buffBrick", trim: "concrete" });
  addPanelJoints(kit, frame, columns);
}

const JOINT = { wide: 0.07, front: 0.012 } as const;

function addPanelJoints(kit: Kit, frame: FacadeFrame, columns: readonly number[]): void {
  const seams = columns.slice(1).flatMap((x, index) => {
    const before = columns[index] ?? x;
    return x - before > COLUMN_PITCH + 0.1 ? [before + COLUMN_PITCH / 2, x - COLUMN_PITCH / 2] : [(before + x) / 2];
  });
  for (const level of [BASE_TOP, ...JOINTS]) addBox(kit, frame, "metalPanel", { x: frame.width / 2, bottom: level - JOINT.wide / 2, top: level + JOINT.wide / 2, width: frame.width, back: 0, front: JOINT.front });
  for (const x of seams) addBox(kit, frame, "metalPanel", { x, bottom: BASE_TOP, top: TOP - 0.25, width: JOINT.wide, back: 0, front: JOINT.front });
}

const CROWN = { spacing: 0.5, wide: 0.24, low: 0.62, high: 0.24, front: 0.12 } as const;

function addCrown(kit: Kit, frame: FacadeFrame): void {
  for (let x = CROWN.spacing / 2; x < frame.width; x += CROWN.spacing) addBox(kit, frame, "concrete", { x, bottom: TOP - CROWN.low, top: TOP - CROWN.high, width: CROWN.wide, back: 0, front: CROWN.front });
}

function addNorthEntrance(kit: Kit): void {
  const { left, right } = SLIT_STRIP;
  for (const x of [left, 28.2, 29.1, right]) addBox(kit, NORTH, "concrete", { x, bottom: -2.2, top: TOP - 0.25, width: 0.16, back: 0, front: 0.16 });
  addBox(kit, NORTH, "concrete", { x: (left + right) / 2, bottom: -2.2, top: BASE_TOP, width: right - left, back: 0, front: 0.1 });
  addCurtain(kit, NORTH, { left: left + 0.2, right: right - 0.2, bottom: -4.5, top: -2.2, columns: 2, rows: 1, frameMaterial: "sash" });
  addGlassDoors(kit, NORTH, { x: (left + right) / 2, floor: -4.5, frameMaterial: "sash" });
}

const WEST_STRIP = { left: 8.9, right: 13.5, slits: [9.5, 10.35, 11.2, 12.05, 12.9] } as const;

function addWestEnd(kit: Kit): void {
  const { left, right, slits } = WEST_STRIP;
  const zAt = (along: number): number => SLAB.z[0] + along;
  const part = (from: number, to: number): FacadeFrame => facadeFrame(point(SLAB.x[0], zAt(to)), point(SLAB.x[0], zAt(from)));
  for (const [from, to] of [[0, left], [right, WEST.width]] as const) addPlainWall(kit, part(from, to), { bottom: FOOT, top: TOP, material: "buffBrick" });
  const windows = FLOORS.flatMap(({ sill, height }) => slits.map((x): WindowSpot => ({ opening: { x: x - left, bottom: sill + 0.2, width: 0.46, height }, panes: [1, 1] })));
  addWindowedWall(kit, part(left, right), { foot: FOOT, top: TOP, windows, wall: "concrete", trim: "concrete" });
  for (const x of [left, 9.92, 10.77, 11.62, 12.47, right]) addBox(kit, WEST, "concrete", { x, bottom: BASE_TOP, top: TOP - 0.25, width: 0.14, back: 0, front: 0.18 });
  addWestEntrance(kit, (left + right) / 2);
}

const CANOPY = { x: [268.2, 274.9], z: [-105.5, -94.7], bottom: -0.05, top: 0.35, floor: -2.95 } as const;

function addWestEntrance(kit: Kit, middle: number): void {
  const { x, z, bottom, top, floor } = CANOPY;
  addBand(kit, { outline: cornersOf({ x, z }), bottom, top, edge: "concrete", underside: "concrete" });
  addCurtain(kit, WEST, { left: middle - 3.4, right: middle + 3.4, bottom: floor, top: bottom, columns: 4, rows: 2, frameMaterial: "bronze" });
  addGlassDoors(kit, WEST, { x: middle, floor, frameMaterial: "bronze" });
  addVault(kit, middle);
  for (const aside of [-VAULT.support, VAULT.support]) addBox(kit, WEST, "concrete", { x: middle + aside, bottom: floor - 1, top: bottom - VAULT.deep, width: 0.4, back: 4.2, front: 4.9 });
  for (const aside of [-4.5, 4.5]) {
    addBox(kit, WEST, "buffBrick", { x: middle + aside, bottom: floor - 1, top: floor + 0.85, width: 4.6, back: 5.3, front: 5.7 });
    addBox(kit, WEST, "concrete", { x: middle + aside, bottom: floor + 0.85, top: floor + 0.97, width: 4.7, back: 5.25, front: 5.75 });
  }
}

const VAULT = { support: 3.6, reach: 5.3, deep: 0.75, slices: 60, front: 6.1 } as const;

function vaultDrop(aside: number): number {
  const { support, reach, deep } = VAULT;
  return aside <= support ? deep * (aside / support) ** 2 : deep * ((reach - aside) / (reach - support)) ** 2;
}

function addVault(kit: Kit, middle: number): void {
  const { reach, slices, front } = VAULT;
  const width = (2 * reach) / slices;
  for (let slice = 0; slice < slices; slice++) {
    const aside = -reach + (slice + 0.5) * width;
    addBox(kit, WEST, "concrete", { x: middle + aside, bottom: CANOPY.bottom - vaultDrop(Math.abs(aside)) - 0.01, top: CANOPY.bottom, width, back: 0.2, front });
  }
}

const STUB_PAIR = [1.45, 2.75] as const;

function addEastEnd(kit: Kit): void {
  const stubNorth = facadeFrame(point(SLAB.x[1], STUB.z[0]), point(STUB.x[1], STUB.z[0]));
  addPlainWall(kit, stubNorth, { bottom: FOOT, top: TOP, material: "buffBrick" });
  addPlainWall(kit, facadeFrame(point(SLAB.x[1], SLAB.z[0]), point(SLAB.x[1], STUB.z[0])), { bottom: FOOT, top: TOP, material: "buffBrick" });
  addPlainWall(kit, facadeFrame(point(EAST_X, STUB.z[1]), point(EAST_X, SLAB.z[1])), { bottom: FOOT, top: TOP, material: "buffBrick" });
  const windows = FLOORS.flatMap(({ sill, height }) => STUB_PAIR.map((x, index): WindowSpot => ({ opening: { x, bottom: sill + index * 0.45, width: 0.6, height }, panes: [1, 1] })));
  const stubEast = frameOf(STUB, "east");
  for (const frame of [stubEast, facadeFrame(point(STUB.x[1], STUB.z[1]), point(EAST_X, STUB.z[1]))]) {
    addWindowedWall(kit, frame, { foot: FOOT, top: TOP, windows, wall: "concrete", trim: "concrete" });
    for (const level of [BASE_TOP, ...JOINTS]) addBox(kit, frame, "metalPanel", { x: frame.width / 2, bottom: level - 0.035, top: level + 0.035, width: frame.width, back: 0, front: JOINT.front });
  }
  addGlassDoors(kit, stubEast, { x: 2.1, floor: -4.95, frameMaterial: "sash" });
}

function addStairTower(kit: Kit, plot: Plot): void {
  addParapetBlock(kit, { plot, foot: FOOT, top: TOP + 0.25, drop: 0.3, wall: "buffBrick", coping: "concrete" });
  for (const side of ["east", "west"] as const) {
    const frame = frameOf(plot, side);
    for (const { sill, height } of FLOORS) {
      for (const [index, x] of [0.7, 1.7].entries()) addFramedWindow(kit, frame, { left: x - 0.24, right: x + 0.24, bottom: sill - 0.6 + index * 0.45, top: sill - 0.6 + index * 0.45 + height, panes: 1 });
    }
  }
}

const PENTHOUSES: readonly (Plot & Readonly<{ top: number }>)[] = [{ x: [287, 311.3], z: [-105, -96.7], top: 26.6 }, { x: [343.8, 356], z: [-103.2, -93], top: 26.5 }];
const DOMES = [{ x: 336.9, z: -96, radius: 2.8, top: 29.6 }, { x: 329.2, z: -94, radius: 2.2, top: 27.2 }] as const;
const DISH = { x: 320.5, z: -93, radius: 3.1, middle: 26.2 } as const;

function addRoofGear(kit: Kit): void {
  const roof = TOP - 0.4;
  for (const { x, z, top } of PENTHOUSES) addParapetBlock(kit, { plot: { x, z }, foot: roof, top, drop: 0.2, wall: "concrete", coping: "concrete" });
  for (const { x, z, radius, top } of DOMES) {
    addRoundColumns(kit, { spots: [point(x, z)], radius, bottom: roof, top: top - radius, material: "paleMetal" });
    kit.add("paleMetal", new SphereGeometry(radius, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), new Matrix4().makeTranslation(x, top - radius, z));
  }
  addRoundColumns(kit, { spots: [point(DISH.x, DISH.z)], radius: 0.18, bottom: roof, top: DISH.middle - 1.2, material: "lightMetal" });
  const tilt = new Matrix4().makeTranslation(DISH.x, DISH.middle + 1.4, DISH.z).multiply(new Matrix4().makeRotationX(0.7));
  kit.add("paleMetal", new SphereGeometry(DISH.radius, 28, 8, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28), tilt);
}

export const VAN_ALLEN_LETTERS: readonly Sign[] = [
  { width: 4, height: 0.5, color: "#efe9dc", lines: [{ text: "VAN ALLEN HALL", font: "600 112px Helvetica, Arial, sans-serif", baseline: 104 }], matrix: placedIn(WEST, 2.6, 2.4, 0.06) },
];

const WEST_BEDS = [-107.9, -92].flatMap((z) => [[-0.4, 0], [1.1, 0.5], [2.6, 0], [4.1, 0.6]].map(([out = 0, shift = 0]) => ({ x: 272.8 - out, z: z + shift, height: 1.7, crownRadius: 1.05 })));
const PORCH_BED = Array.from({ length: 6 }, (_, index) => ({ x: 334.2 + index * 1.55, z: -41.6 + (index % 2) * 0.5, height: 1.1, crownRadius: 0.55 }));
export const vanAllenPlants = [...WEST_BEDS, ...PORCH_BED].map((shrub) => ({ ...shrub, species: "shrub" as const }));
