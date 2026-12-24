import type { BufferGeometry } from "three";
import { addBrickPilaster, addDeepCornice, addStoneDoorcase } from "../../../src/architecture/brickOrder";
import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";

export const TROWBRIDGE_ID = 116272060;
export const TROWBRIDGE_FACE = { x: -13.45, north: -244.8, south: -216.35, west: -28.7 } as const;
const BRICK = "redBrick";
const STONE = "precast";
const WHITE = "paleMetal";

const { x: FACE, north: NORTH, south: SOUTH, west: WEST } = TROWBRIDGE_FACE;
const east = facadeFrame({ x: FACE, z: NORTH }, { x: FACE, z: SOUTH });
const south = facadeFrame({ x: FACE, z: SOUTH }, { x: WEST, z: SOUTH });

const FOOT = -1.8;
const SHAFT = 1.5;
const NECK = 10.75;
const ARCHITRAVE = { bottom: 11.85, top: 12.25 } as const;
const FRIEZE_TOP = 13.2;
const TOP = 14.6;
const PORCH = { width: 9, out: 0.3 } as const;
const PILASTER_OUT = 0.42;
const DOOR = { x: 4.5, floor: 0.95, width: 1.75, height: 3.55 } as const;

const PORCH_PILASTERS = [0.62, 2.12, 6.88, 8.38] as const;
const BAY_PILASTERS = [12.8, 17.3, 21.8, 27.2] as const;
const BAY_WINDOWS = [10.85, 15.05, 19.55, 24.5] as const;
const PORCH_PILASTER = 1.24;
const BAY_PILASTER = 1.15;

export function buildTrowbridgeFront(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addEastWall(kit);
  addOrder(kit);
  addDoor(kit);
  addSouthWall(kit);
  addSteps(kit);
  return kit.build();
}

const spot = (x: number, [bottom, top]: readonly [number, number], look: Pick<WindowSpot, "panes"> & Readonly<{ width: number }>): WindowSpot => ({ opening: { x, bottom, width: look.width, height: top - bottom }, panes: look.panes });

function addEastWall(kit: Kit): void {
  const bays = BAY_WINDOWS.flatMap((x) => [
    spot(x, [1.35, 3.95], { width: 1.75, panes: [1, 2] }),
    spot(x, [6, 8.15], { width: 2.45, panes: [2, 2] }),
    spot(x, [9.2, 11.1], { width: 2.45, panes: [2, 2] }),
  ]);
  const porch = [spot(DOOR.x, [6.4, 8.35], { width: 1.15, panes: [1, 2] }), spot(DOOR.x, [9.2, 11.1], { width: 3, panes: [3, 2] })];
  addWindowedWall(kit, east, { foot: FOOT, top: TOP - 0.4, wall: BRICK, trim: STONE, windows: [...bays, ...porch] });
  addBox(kit, east, BRICK, { x: east.width - 0.1, bottom: FOOT, top: TOP - 0.4, width: 0.2, back: -0.5, front: 0 });
  addBox(kit, east, STONE, { x: (PORCH.width + east.width) / 2, bottom: FOOT, top: 1.1, width: east.width - PORCH.width, back: 0, front: 0.12 });
  for (const x of BAY_WINDOWS) addStoneWindow(kit, x);
  for (const side of [-1, 1]) addBox(kit, east, STONE, { x: DOOR.x + side * 0.78, bottom: 6.25, top: 8.6, width: 0.3, back: 0, front: 0.12 });
  addBox(kit, east, STONE, { x: DOOR.x, bottom: 8.35, top: 8.75, width: 2, back: 0, front: 0.16 });
  addBox(kit, east, STONE, { x: DOOR.x, bottom: 6.15, top: 6.38, width: 2.1, back: 0, front: 0.2 });
}

function addStoneWindow(kit: Kit, x: number): void {
  for (const side of [-1, 1]) addBox(kit, east, STONE, { x: x + side * 1.04, bottom: 1.1, top: 4.7, width: 0.34, back: 0, front: 0.13 });
  addBox(kit, east, STONE, { x, bottom: 3.95, top: 4.7, width: 1.75, back: 0, front: 0.13 });
  addBox(kit, east, STONE, { x, bottom: 4.7, top: 4.9, width: 2.6, back: 0, front: 0.36 });
}

function addOrder(kit: Kit): void {
  const order = { foot: 0, shaft: SHAFT, neck: NECK, top: ARCHITRAVE.bottom, brick: BRICK, stone: STONE } as const;
  for (const x of PORCH_PILASTERS) addBrickPilaster(kit, east, { ...order, x, width: PORCH_PILASTER, out: PILASTER_OUT + PORCH.out });
  for (const x of BAY_PILASTERS) addBrickPilaster(kit, east, { ...order, x, width: BAY_PILASTER, out: PILASTER_OUT });
  const entablature = [{ left: 0, right: PORCH.width, out: PILASTER_OUT + PORCH.out }, { left: PORCH.width, right: east.width, out: PILASTER_OUT }] as const;
  for (const { left, right, out } of entablature) {
    const [x, width] = [(left + right) / 2, right - left];
    addBox(kit, east, STONE, { x, bottom: ARCHITRAVE.bottom, top: ARCHITRAVE.bottom + 0.22, width, back: 0, front: out + 0.05 });
    addBox(kit, east, STONE, { x, bottom: ARCHITRAVE.bottom + 0.22, top: ARCHITRAVE.top, width, back: 0, front: out + 0.14 });
    addBox(kit, east, BRICK, { x, bottom: ARCHITRAVE.top, top: FRIEZE_TOP, width, back: 0, front: out });
  }
  for (const x of PORCH_PILASTERS) addBox(kit, east, STONE, { x: x + 0.1 * Math.sign(DOOR.x - x), bottom: ARCHITRAVE.top, top: FRIEZE_TOP, width: 0.56, back: 0, front: PILASTER_OUT + PORCH.out + 0.06 });
  for (const x of BAY_PILASTERS) addBox(kit, east, STONE, { x, bottom: 12.45, top: 13, width: 0.6, back: 0, front: PILASTER_OUT + 0.04 });
  addBox(kit, east, STONE, { x: DOOR.x, bottom: 12.4, top: 13.05, width: 3.1, back: 0, front: PILASTER_OUT + PORCH.out + 0.06 });
  addDeepCornice(kit, east, { left: -0.9, right: PORCH.width + 0.6, bottom: FRIEZE_TOP, top: TOP, reach: 1.45, back: -1.6, stone: STONE, coping: WHITE });
  addDeepCornice(kit, east, { left: PORCH.width - 0.3, right: east.width + 0.9, bottom: FRIEZE_TOP, top: TOP - 0.04, reach: 1.15, back: -1.6, stone: STONE, coping: WHITE });
}

function addDoor(kit: Kit): void {
  const { x, floor, width, height } = DOOR;
  addStoneDoorcase(kit, east, { x, floor, opening: { width, height }, architrave: 0.48, shelf: 5.7, out: 0.3, stone: STONE });
  addBox(kit, east, "door", { x, bottom: floor, top: floor + height, width, back: 0, front: 0.05 });
  addBox(kit, east, "curtainGlass", { x, bottom: floor + 2.65, top: floor + height - 0.06, width: width - 0.12, back: 0.05, front: 0.07 });
  for (const side of [-1, 1]) {
    addBox(kit, east, "curtainGlass", { x: x + side * 0.43, bottom: floor + 1, top: floor + 2.15, width: 0.52, back: 0.05, front: 0.08 });
    addBox(kit, east, "steel", { x: x + side * 0.09, bottom: floor + 0.8, top: floor + 1.2, width: 0.04, back: 0.05, front: 0.14 });
    addBox(kit, east, "bronze", { x: x + side * 2.05, bottom: 3.7, top: 4, width: 0.2, back: 0, front: 0.24 });
  }
}

function addSouthWall(kit: Kit): void {
  const at = (fromCorner: number): number => south.width - fromCorner;
  const rows = [[1.2, 4.2], [6.1, 8.4], [9.25, 11.3]] as const;
  const windows = [
    ...rows.map((row) => spot(at(7), row, { width: 2.8, panes: [3, 2] })),
    ...rows.map((row) => spot(at(12.2), row, { width: 2.8, panes: [3, 2] })),
    spot(at(2.2), rows[1], { width: 0.95, panes: [1, 2] }),
    ...[2.2, 3.75].map((aside) => spot(at(aside), rows[2], { width: 0.95, panes: [1, 2] })),
  ];
  addWindowedWall(kit, south, { foot: FOOT, top: TOP - 0.3, wall: BRICK, trim: BRICK, frameMaterial: "sash", windows });
  addBox(kit, south, BRICK, { x: 0.1, bottom: FOOT, top: TOP - 0.3, width: 0.2, back: -0.5, front: 0 });
  addBox(kit, south, WHITE, { x: south.width / 2, bottom: TOP - 0.3, top: TOP - 0.05, width: south.width, back: -0.8, front: 0.12 });
}

const STEP = { tread: 0.34, riser: 0.14, landing: 1.45 } as const;
export const TROWBRIDGE_STEPS = Array.from({ length: 5 }, (_, index) => ({
  left: 1.3 - index * STEP.tread, right: 7.7 + index * STEP.tread, front: STEP.landing + index * STEP.tread, top: DOOR.floor - index * STEP.riser,
}));

function addSteps(kit: Kit): void {
  for (const { left, right, front, top } of TROWBRIDGE_STEPS) addBox(kit, east, "concrete", { x: (left + right) / 2, bottom: -0.6, top, width: right - left, back: 0, front });
}

export const TROWBRIDGE_LETTERS: readonly Sign[] = [
  { width: 2.9, height: 0.6, color: "#8a7f6a", lines: [{ text: "DENTISTRY", font: "600 132px Georgia, 'Times New Roman', serif", baseline: 152 }], matrix: placedIn(east, DOOR.x, 12.72, PILASTER_OUT + PORCH.out + 0.075) },
  { width: 1.6, height: 0.3, color: "#d6b04a", lines: [{ text: "TROWBRIDGE HALL", font: "600 98px Arial, sans-serif", baseline: 130 }], matrix: placedIn(east, DOOR.x, DOOR.floor + 3.1, 0.085) },
];
