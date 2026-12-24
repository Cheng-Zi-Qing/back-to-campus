import { CylinderGeometry, Matrix4 } from "three";
import { addBalusters, addSlopedBar } from "../../../src/architecture/balustrade";
import type { AddStone } from "../../../src/architecture/balustrade";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { cornersOf, addParapetBlock, addPlainWall } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addHippedRoof, addPointedRoof } from "../../../src/architecture/pitchedRoof";
import { FLOOR, FOOT, LEVEL, MATERIAL, NORTH_CORNER, PAVILION, RIDGE, WALL_TOP } from "./currierPlan";
import { addDormerRow, addDressedWall, archAt } from "./currierWall";

const { brick, stone, white, roof } = MATERIAL;
const COLUMNS = { inner: 3.07, outer: 6.6 } as const;
const CROWN: Plot = { x: [-4, 4], z: [-16.5, -11] };
const REAR_TOWER: Plot = { x: [-1.6, 5.6], z: [-18.4, -13] };
const NORTH_CROWN: Plot = { x: [-3.6, 3.6], z: [-11, -7.4] };
const CROWN_FOOT = 23.2;
const SIDE_COLUMNS = [-COLUMNS.outer, -COLUMNS.inner, 0, COLUMNS.inner, COLUMNS.outer] as const;

export function addPavilion(kit: Kit): void {
  const front = frameOf(PAVILION, "south");
  const middle = front.width / 2;
  const arches = [archAt(middle - COLUMNS.outer, 0.85), archAt(middle - COLUMNS.inner, 1.6), archAt(middle + COLUMNS.inner, 1.6), archAt(middle + COLUMNS.outer, 0.85)];
  addDressedWall(kit, front, { bays: SIDE_COLUMNS.map((aside) => ({ x: middle + aside, width: 1.3 })), arches, corners: ["start", "end"] });
  addReturns(kit, PAVILION);
  addEntrance(kit, front);
  addRoofRailing(kit);
  addPavilionRoof(kit);
}

const RETURN = { deep: 2.5, window: 0.7 } as const;

function addReturns(kit: Kit, { x, z: [back, front] }: Plot): void {
  for (const side of ["east", "west"] as const) {
    addPlainWall(kit, frameOf({ x, z: [back, front - RETURN.deep] }, side), { bottom: FOOT, top: WALL_TOP, material: brick });
    const bay = { x: RETURN.deep / 2, width: RETURN.window };
    const arches = [{ ...archAt(bay.x, RETURN.window), crown: "low" as const, springing: 7.35, rise: 0.02 }];
    addDressedWall(kit, frameOf({ x, z: [front - RETURN.deep, front] }, side), { bays: [bay], arches, corners: [side === "east" ? "start" : "end"] });
  }
}

const inset = ({ x: [west, east], z: [north, south] }: Plot, by: number): Plot => ({ x: [west + by, east - by], z: [north, south - by] });

function addPavilionRoof(kit: Kit): void {
  addHippedRoof(kit, { base: cornersOf(inset(PAVILION, 0.8)), crown: cornersOf(CROWN), eaves: WALL_TOP + 0.1, top: CROWN_FOOT, material: roof });
  addDormerRow(kit, { ...PAVILION, z: [PAVILION.z[0], PAVILION.z[1] - 0.9] }, { side: "south", spots: [-COLUMNS.inner, 0, COLUMNS.inner] });
  addParapetBlock(kit, { plot: CROWN, foot: CROWN_FOOT - 0.4, top: CROWN_FOOT + 1.3, drop: 0.15, wall: white, coping: white });
  const crown = frameOf(CROWN, "south");
  addBox(kit, crown, white, { x: crown.width / 2, bottom: CROWN_FOOT + 0.95, top: CROWN_FOOT + 1.35, width: crown.width + 0.9, back: -5.9, front: 0.45 });
  for (const x of [-4.4, 4.4]) {
    const stack: Plot = { x: [x - 0.6, x + 0.6], z: [-15.4, -14.2] };
    addParapetBlock(kit, { plot: stack, foot: 19, top: CROWN_FOOT + 1.4, drop: 0.1, wall: brick, coping: brick });
    addPointedRoof(kit, { corners: cornersOf({ x: [x - 1, x + 1], z: [-15.8, -13.8] }), eaves: CROWN_FOOT + 1.55, peak: CROWN_FOOT + 2.3, material: "terracotta" });
  }
}

const RAILING = { high: 1, block: 1.5, setBack: 0.2 } as const;

function addRoofRailing(kit: Kit): void {
  const [west, east] = PAVILION.x;
  const z = PAVILION.z[1] - RAILING.setBack;
  const add: AddStone = (geometry, placement) => kit.add(white, geometry, placement);
  const frame = frameOf({ x: [west, east], z: [z - 1, z] }, "south");
  const blocks = [0.75, 4.35, 7.65, 10.73, 14.03, frame.width - 0.75];
  for (const x of blocks) addBox(kit, frame, white, { x, bottom: WALL_TOP, top: WALL_TOP + RAILING.high + 0.08, width: RAILING.block, back: -0.35, front: 0.02 });
  const runs = blocks.slice(1).map((x, index) => [west + (blocks[index] ?? 0) + RAILING.block / 2, west + x - RAILING.block / 2] as const);
  for (const [from, to] of runs) {
    const ends = { from: { x: from, y: WALL_TOP, z: z - 0.16 }, to: { x: to, y: WALL_TOP, z: z - 0.16 } };
    addSlopedBar(add, { ...ends, bottom: 0, top: 0.14, thickness: 0.3 });
    addSlopedBar(add, { ...ends, bottom: 0.83, top: 1, thickness: 0.34 });
    addBalusters(add, [{ ...ends.from, x: from - 0.39 }, { ...ends.to, x: to + 0.39 }]);
  }
  for (const side of ["east", "west"] as const) {
    const flank = frameOf(PAVILION, side);
    addBox(kit, flank, white, { x: flank.width / 2, bottom: WALL_TOP - 0.5, top: WALL_TOP + RAILING.high, width: flank.width, back: -0.35, front: 0.02 });
  }
}

const DOORWAY = { half: 0.95, pier: 0.5, high: 2.75, lintel: 0.75 } as const;
const STEPS = { half: 3.9, landing: 6.6, count: 10, rise: 0.165, tread: 0.36, pier: 0.9 } as const;
const CANOPY = { half: 5.8, strips: 24, level: 8.55, reach: 2.5, least: 0.7, thick: 0.1 } as const;

function addDoorway(kit: Kit, front: FacadeFrame): void {
  const middle = front.width / 2;
  const { half, pier, high, lintel } = DOORWAY;
  for (const side of [-1, 1]) addBox(kit, front, stone, { x: middle + side * (half + pier / 2), bottom: FOOT, top: FLOOR + high, width: pier, back: 0, front: 0.35 });
  addBox(kit, front, stone, { x: middle, bottom: FLOOR + high, top: FLOOR + high + lintel, width: 2 * (half + pier) + 0.2, back: 0, front: 0.42 });
  addBox(kit, front, "door", { x: middle, bottom: FLOOR, top: FLOOR + high, width: 2 * half, back: 0, front: 0.06 });
  addGlassDoors(kit, front, { x: middle, floor: FLOOR });
}

const DOOR_BALCONY = { half: 1.6, reach: 0.5, high: 0.75, bar: 0.05, gap: 0.2 } as const;

function addDoorBalcony(kit: Kit, front: FacadeFrame): void {
  const middle = front.width / 2;
  const { half, reach, high, bar, gap } = DOOR_BALCONY;
  const base = LEVEL.string + 0.34;
  addBox(kit, front, stone, { x: middle, bottom: LEVEL.string - 0.2, top: base, width: 2 * half + 0.2, back: 0, front: reach + 0.1 });
  addBox(kit, front, "bronze", { x: middle, bottom: base + high - bar, top: base + high, width: 2 * half, back: reach - bar, front: reach });
  const bars = Math.round((2 * half) / gap);
  for (let index = 0; index <= bars; index++) addBox(kit, front, "bronze", { x: middle - half + (index * 2 * half) / bars, bottom: base, top: base + high, width: bar / 2, back: reach - bar, front: reach });
  for (const side of [-1, 1]) addBox(kit, front, "bronze", { x: middle + side * half, bottom: base + high - bar, top: base + high, width: bar, back: 0, front: reach });
}

function addEntrance(kit: Kit, front: FacadeFrame): void {
  const middle = front.width / 2;
  addDoorway(kit, front);
  addCanopy(kit, front, middle);
  addSteps(kit, front, middle);
}

function addCanopy(kit: Kit, front: FacadeFrame, middle: number): void {
  const { half, strips, level, reach, least, thick } = CANOPY;
  const wide = (2 * half) / strips;
  for (let strip = 0; strip < strips; strip++) {
    const x = -half + (strip + 0.5) * wide;
    const front2 = least + (reach - least) * (1 - (x / half) ** 2);
    addBox(kit, front, "copper", { x: middle + x, bottom: level, top: level + thick, width: wide - 0.04, back: 0, front: front2 });
    addBox(kit, front, "bronze", { x: middle + x, bottom: level - 0.14, top: level, width: wide, back: front2 - 0.12, front: front2 });
  }
  for (const x of [-4.4, -1.75, 1.75, 4.4]) {
    addBox(kit, front, "bronze", { x: middle + x, bottom: level - 0.9, top: level, width: 0.14, back: 0, front: 0.16 });
    addBox(kit, front, "bronze", { x: middle + x, bottom: level - 0.24, top: level, width: 0.14, back: 0, front: 1.1 });
  }
}

function addSteps(kit: Kit, front: FacadeFrame, middle: number): void {
  const { half, landing, count, rise, tread, pier } = STEPS;
  addBox(kit, front, "concrete", { x: middle, bottom: 2, top: FLOOR, width: 2 * half, back: 0, front: landing });
  for (let step = 1; step < count; step++) addBox(kit, front, "concrete", { x: middle, bottom: 2, top: FLOOR - step * rise, width: 2 * half, back: landing + (step - 1) * tread, front: landing + step * tread });
  const end = landing + (count - 1) * tread + 0.2;
  for (const side of [-1, 1]) {
    const x = middle + side * (half + pier / 2);
    addPier(kit, front, { x, back: landing - 1.1, width: pier, top: FLOOR + 0.55 });
    addBox(kit, front, brick, { x, bottom: 2, top: FLOOR - 0.6, width: pier * 0.6, back: landing - 0.2, front: end });
    addPier(kit, front, { x, back: end, width: pier, top: FLOOR - 0.5 });
    addTwinLamp(kit, front, { x: middle + side * (half + 0.5), out: landing - 1.7, foot: FLOOR - 0.1 });
  }
}

function addPier(kit: Kit, front: FacadeFrame, { x, back, width, top }: Readonly<{ x: number; back: number; width: number; top: number }>): void {
  addBox(kit, front, brick, { x, bottom: 2, top, width, back, front: back + width });
  addBox(kit, front, stone, { x, bottom: top, top: top + 0.13, width: width + 0.14, back: back - 0.07, front: back + width + 0.07 });
}

const LAMP = { high: 4.6, arm: 0.55, pole: 0.055 } as const;

function addTwinLamp(kit: Kit, front: FacadeFrame, { x, out, foot }: Readonly<{ x: number; out: number; foot: number }>): void {
  const { high, arm, pole } = LAMP;
  const add: AddStone = (geometry, placement) => kit.add("bronze", geometry, placementIn(front, placement));
  const spot = (aside: number): Readonly<{ x: number; z: number }> => ({ x: x + aside, z: out });
  add(new CylinderGeometry(pole, pole * 1.4, high, LAMP_SIDES), new Matrix4().makeTranslation(x, foot + high / 2, out));
  add(new CylinderGeometry(pole * 2, pole * 2.6, 0.7, LAMP_SIDES), new Matrix4().makeTranslation(x, foot + 0.35, out));
  addBox(kit, front, "bronze", { x, bottom: foot + high - 0.35, top: foot + high - 0.28, width: 2 * arm, back: out - 0.03, front: out + 0.03 });
  for (const side of [-1, 1]) {
    const { x: head, z } = spot(side * arm);
    kit.add("frostedGlass", new CylinderGeometry(0.2, 0.11, 0.42, LAMP_SIDES), placementIn(front, new Matrix4().makeTranslation(head, foot + high + 0.1, z)));
    add(new CylinderGeometry(0.1, 0.05, 0.3, LAMP_SIDES), new Matrix4().makeTranslation(head, foot + high - 0.22, z));
    add(new CylinderGeometry(0.08, 0.32, 0.16, LAMP_SIDES), new Matrix4().makeTranslation(head, foot + high + 0.38, z));
  }
}

const LAMP_SIDES = 12;
const placementIn = (front: FacadeFrame, placement: Matrix4): Matrix4 => front.matrix.clone().multiply(placement);

export function addNorthCorner(kit: Kit): void {
  const front = frameOf(NORTH_CORNER, "south");
  const middle = front.width / 2;
  const bays = SIDE_COLUMNS.map((aside) => ({ x: middle + aside * 0.95, width: 1.3 }));
  const arches = bays.filter((_, index) => index !== 2).map(({ x }, index) => (index === 0 || index === 3 ? { ...archAt(x, 0.95), crown: "low" as const, springing: 7.35, rise: 0.02 } : archAt(x, 1.6)));
  addDressedWall(kit, front, { bays, arches, corners: ["start", "end"] });
  addDoorway(kit, front);
  addDoorBalcony(kit, front);
  addParapetBlock(kit, { plot: REAR_TOWER, foot: 17, top: 24.35, drop: 0.2, wall: brick, coping: stone });
  addReturns(kit, NORTH_CORNER);
  addHippedRoof(kit, { base: cornersOf({ x: [NORTH_CORNER.x[0] - 0.4, NORTH_CORNER.x[1] + 0.4], z: [NORTH_CORNER.z[0], 0.5] }), crown: cornersOf(NORTH_CROWN), eaves: WALL_TOP, top: RIDGE + 0.1, material: roof });
  addPlane(kit, { outline: cornersOf(NORTH_CROWN), height: RIDGE + 0.1, material: roof, facing: "up" });
  addDormerRow(kit, NORTH_CORNER, { side: "south", spots: [-COLUMNS.inner, 0, COLUMNS.inner] });
  addBox(kit, front, stone, { x: front.width / 2, bottom: LEVEL.string, top: LEVEL.string + 0.34, width: front.width, back: -0.05, front: 0.08 });
}
