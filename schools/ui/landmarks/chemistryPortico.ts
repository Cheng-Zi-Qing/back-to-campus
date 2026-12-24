import { CylinderGeometry } from "three";
import { addArchGlass } from "../../../src/architecture/arcade";
import { addLeafColumn, addPediment, addQuoins, addRoundWindow } from "../../../src/architecture/classicalParts";
import type { Quoins } from "../../../src/architecture/classicalParts";
import { addBox } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import { placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening } from "../../../src/architecture/parts";
import { halfRing } from "../../../src/architecture/romanesque";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";

const BRICK = "redBrick";
const STONE = "smoothStone";
const FLOOR = 1.2;
export const COLUMNS_AT = [-4.75, -1.8, 1.8, 4.75] as const;
const PORTICO_HALF = 5.3;
const SIDE_BAY = 6.75;
const COLUMN = { out: 0.5, radius: 0.42 } as const;
const BEAM = { low: 9.5, top: 10.85, out: 0.95 } as const;
const ATTIC = { cornice: 13.65, top: 15.45, pier: 15.75 } as const;
const DOORS = [{ x: -3.27, width: 1.15, leaves: 1, shape: "triangle" }, { x: 0, width: 1.95, leaves: 2, shape: "arc" }, { x: 3.27, width: 1.15, leaves: 1, shape: "triangle" }] as const;
const DOOR = { leaf: 2.45, head: 4.55, pediment: 5.3, peak: 6.35 } as const;
const ARCH = { floor: 3, springing: 5.65, radius: 0.78, ring: 0.3 } as const;
const LINING = { thick: 0.04, back: -0.3, front: 0.06 } as const;
const OCULUS = { y: 8.25, radius: 0.62, ring: 0.3 } as const;

type Pavilion = Readonly<{ foot: number; top: number; quoins: Omit<Quoins, "corner"> }>;

export const NAME_ON_DOOR = { width: 1.6, height: 0.4, level: FLOOR + DOOR.leaf + 0.5, out: 0.16 } as const;

export function addChemistryPortico(kit: Kit, frame: FacadeFrame, { foot, top, quoins }: Pavilion): void {
  const middle = frame.width / 2;
  const sideWindows = [-1, 1].map((side): WindowSpot => ({ opening: { x: middle + side * SIDE_BAY, bottom: 11.1, width: 1.45, height: 2.1 }, panes: [4, 6] }));
  const doorWindows = DOORS.flatMap(({ x }): WindowSpot[] => [{ opening: { x: middle + x, bottom: 6.65, width: 1.3, height: 2.3 }, panes: [4, 6] }, { opening: { x: middle + x, bottom: 11.2, width: 1.3, height: 1.9 }, panes: [4, 5] }]);
  addWindowedWall(kit, frame, { foot, top, wall: BRICK, trim: STONE, windows: [...sideWindows, ...doorWindows] });
  for (const corner of ["start", "end"] as const) addQuoins(kit, frame, { ...quoins, corner });
  for (const side of [-1, 1]) addSideBay(kit, frame, middle + side * SIDE_BAY);
  addStoneFace(kit, frame, middle);
  for (const { opening } of doorWindows) addStoneLining(kit, frame, opening);
  for (const door of DOORS) addDoor(kit, frame, { ...door, x: middle + door.x });
  for (const x of COLUMNS_AT) addLeafColumn(kit, frame, { x: middle + x, out: COLUMN.out, floor: FLOOR - 0.05, top: BEAM.low, radius: COLUMN.radius, stone: STONE });
  addBeam(kit, frame, middle);
  addAttic(kit, frame, middle);
  for (const [x, radius, high] of [[-2.1, 0.5, 0.38], [2.1, 0.5, 0.38], [6.2, 0.75, 0.85]] as const) kit.add("concrete", new CylinderGeometry(radius, radius * 0.72, high, 20), placedIn(frame, middle + x, FLOOR + high / 2, 2.1));
}

function addSideBay(kit: Kit, frame: FacadeFrame, x: number): void {
  const { floor, springing, radius, ring } = ARCH;
  addRoundWindow(kit, frame, { x, ...OCULUS, out: 0.12, stone: STONE });
  addArchGlass(kit, { ...frame, matrix: placedIn(frame, 0, 0, 0.32) }, { x, floor, springing, radius, bars: "sash" });
  kit.add(STONE, halfRing(radius, radius + ring, 0.13), placedIn(frame, x, springing, 0));
  addBox(kit, frame, STONE, { x, bottom: springing + radius, top: springing + radius + ring + 0.12, width: 0.28, back: 0, front: 0.2 });
  for (const side of [-1, 1]) {
    addBox(kit, frame, STONE, { x: x + side * (radius + ring / 2), bottom: floor, top: springing, width: ring, back: 0, front: 0.13 });
    addBox(kit, frame, STONE, { x: x + side * (radius + ring / 2), bottom: FLOOR, top: floor - 0.2, width: ring, back: 0, front: 0.08 });
  }
  addBox(kit, frame, STONE, { x, bottom: floor - 0.2, top: floor, width: 2 * (radius + ring) + 0.25, back: 0, front: 0.24 });
}

function addStoneFace(kit: Kit, frame: FacadeFrame, middle: number): void {
  const skin = 0.045;
  const slab = (from: number, to: number, [bottom, top]: readonly [number, number]): void => addBox(kit, frame, STONE, { x: middle + (from + to) / 2, bottom, top, width: to - from, back: 0, front: skin });
  const half = 1.3 / 2;
  const edges = [-PORTICO_HALF, ...DOORS.flatMap(({ x }) => [x - half, x + half]), PORTICO_HALF];
  slab(-PORTICO_HALF, PORTICO_HALF, [FLOOR - 0.6, 6.65]);
  for (const [low, high] of [[6.65, 8.95], [11.2, 13.1]] as const) for (let pier = 0; pier < edges.length; pier += 2) slab(edges[pier] ?? 0, edges[pier + 1] ?? 0, [low, high]);
  slab(-PORTICO_HALF, PORTICO_HALF, [8.95, 11.2]);
  slab(-PORTICO_HALF, PORTICO_HALF, [13.1, ATTIC.cornice]);
  for (const { x } of DOORS) addBox(kit, frame, STONE, { x: middle + x, bottom: 6.5, top: 6.65, width: 1.85, back: 0, front: 0.18 });
}

function addStoneLining(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening): void {
  const { thick, back, front } = LINING;
  const top = bottom + height;
  for (const side of [-1, 1]) addBox(kit, frame, STONE, { x: x + side * (width - thick) / 2, bottom, top, width: thick, back, front });
  for (const low of [bottom, top - thick]) addBox(kit, frame, STONE, { x, bottom: low, top: low + thick, width, back, front });
}

type Door = Readonly<{ x: number; width: number; leaves: number; shape: "triangle" | "arc" }>;

function addDoor(kit: Kit, frame: FacadeFrame, { x, width, leaves, shape }: Door): void {
  const { leaf, head, pediment, peak } = DOOR;
  const box = (offset: number, [bottom, top]: readonly [number, number], [wide, front]: readonly [number, number], material: "glass" | "fin" | "steel" | typeof STONE): void => addBox(kit, frame, material, { x: x + offset, bottom, top, width: wide, back: 0, front });
  box(0, [FLOOR + leaf, head], [width, 0.09], "glass");
  box(0, [FLOOR + leaf - 0.05, FLOOR + leaf + 0.08], [width, 0.13], "fin");
  for (let index = 0; index < leaves; index++) {
    const each = width / leaves;
    const offset = -width / 2 + (index + 0.5) * each;
    box(offset, [FLOOR, FLOOR + leaf - 0.05], [each - 0.03, 0.1], "fin");
    box(offset, [FLOOR + 1.15, FLOOR + 2.15], [each * 0.56, 0.115], "glass");
    box(offset + (index === 0 ? 1 : -1) * each * 0.38, [FLOOR + 0.95, FLOOR + 1.08], [0.07, 0.17], "steel");
  }
  for (const side of [-1, 1]) box(side * (width / 2 + 0.13), [FLOOR, head + 0.24], [0.26, 0.2], STONE);
  box(0, [head, head + 0.24], [width, 0.2], STONE);
  addPediment(kit, frame, { x, base: pediment, peak, width: width + 1.05, out: 0.45, shape, stone: STONE });
  if (shape !== "arc") return;
  for (const side of [-1, 1]) box(side * (width / 2 + 0.36), [head - 0.25, pediment - 0.12], [0.2, 0.34], STONE);
  box(0, [pediment + 0.2, peak + 0.2], [0.55, 0.52], STONE);
}

function addBeam(kit: Kit, frame: FacadeFrame, middle: number): void {
  const { low, top, out } = BEAM;
  const layer = (bottom: number, high: number, front: number): void => addBox(kit, frame, STONE, { x: middle, bottom, top: high, width: 2 * (PORTICO_HALF + front - out), back: 0, front });
  layer(low, low + 0.2, out);
  layer(low + 0.2, low + 0.42, out + 0.05);
  layer(low + 0.42, low + 0.85, out);
  layer(low + 0.85, low + 1.05, out + 0.18);
  layer(low + 1.05, top, out + 0.42);
}

function addAttic(kit: Kit, frame: FacadeFrame, middle: number): void {
  const { cornice, top, pier } = ATTIC;
  const layer = (x: number, [bottom, high]: readonly [number, number], [width, front]: readonly [number, number], back = 0): void => addBox(kit, frame, STONE, { x: middle + x, bottom, top: high, width, back, front });
  layer(0, [cornice, cornice + 0.4], [2 * PORTICO_HALF, 0.22]);
  layer(0, [cornice + 0.4, cornice + 0.7], [2 * PORTICO_HALF, 0.58]);
  layer(0, [cornice + 0.7, top], [2 * PORTICO_HALF, 0.1], -0.45);
  for (const x of COLUMNS_AT) {
    layer(x, [BEAM.top, cornice], [0.85, 0.4]);
    layer(x, [cornice, cornice + 0.4], [1, 0.52]);
    layer(x, [cornice + 0.4, cornice + 0.7], [1.3, 0.85]);
    layer(x, [cornice + 0.7, pier], [0.95, 0.42], -0.5);
  }
}
