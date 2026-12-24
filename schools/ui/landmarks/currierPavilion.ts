import { addBalusters, addSlopedBar } from "../../../src/architecture/balustrade";
import type { AddStone } from "../../../src/architecture/balustrade";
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
const CROWN_FOOT = 23.2;
const SIDE_COLUMNS = [-COLUMNS.outer, -COLUMNS.inner, 0, COLUMNS.inner, COLUMNS.outer] as const;

export function addPavilion(kit: Kit): void {
  const front = frameOf(PAVILION, "south");
  const middle = front.width / 2;
  const arches = [archAt(middle - COLUMNS.outer, 0.85), archAt(middle - COLUMNS.inner, 1.6), archAt(middle + COLUMNS.inner, 1.6), archAt(middle + COLUMNS.outer, 0.85)];
  addDressedWall(kit, front, { centers: SIDE_COLUMNS.map((aside) => middle + aside), arches, corners: ["start", "end"] });
  for (const side of ["east", "west"] as const) addPlainWall(kit, frameOf(PAVILION, side), { bottom: FOOT, top: WALL_TOP, material: brick });
  addEntrance(kit, front);
  addRoofRailing(kit);
  addPavilionRoof(kit);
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
const STEPS = { half: 3.9, landing: 4.3, count: 5, rise: 0.172, tread: 0.34, pier: 0.9 } as const;
const CANOPY = { half: 5.8, strips: 24, level: 8.55, reach: 2.5, least: 0.7, thick: 0.1 } as const;

function addEntrance(kit: Kit, front: FacadeFrame): void {
  const middle = front.width / 2;
  const { half, pier, high, lintel } = DOORWAY;
  for (const side of [-1, 1]) addBox(kit, front, stone, { x: middle + side * (half + pier / 2), bottom: FOOT, top: FLOOR + high, width: pier, back: 0, front: 0.35 });
  addBox(kit, front, stone, { x: middle, bottom: FLOOR + high, top: FLOOR + high + lintel, width: 2 * (half + pier) + 0.2, back: 0, front: 0.42 });
  addBox(kit, front, "door", { x: middle, bottom: FLOOR, top: FLOOR + high, width: 2 * half, back: 0, front: 0.06 });
  addGlassDoors(kit, front, { x: middle, floor: FLOOR });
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
  const end = 10.6;
  for (const side of [-1, 1]) {
    const x = middle + side * (half + pier / 2);
    addBox(kit, front, brick, { x, bottom: 2, top: FLOOR + 0.55, width: pier, back: 4.8, front: 5.8 });
    addBox(kit, front, stone, { x, bottom: FLOOR + 0.55, top: FLOOR + 0.68, width: pier + 0.14, back: 4.73, front: 5.87 });
    addBox(kit, front, brick, { x, bottom: 2, top: FLOOR - 0.75, width: pier * 0.6, back: 5.8, front: end });
    addBox(kit, front, brick, { x, bottom: 2, top: FLOOR - 0.5, width: pier, back: end, front: end + 0.9 });
    addBox(kit, front, stone, { x, bottom: FLOOR - 0.5, top: FLOOR - 0.38, width: pier + 0.14, back: end - 0.07, front: end + 0.97 });
  }
}

export function addNorthCorner(kit: Kit): void {
  const front = frameOf(NORTH_CORNER, "south");
  const centers = SIDE_COLUMNS.map((aside) => front.width / 2 + aside * 0.95);
  addDressedWall(kit, front, { centers, arches: centers.map((x) => archAt(x)), corners: ["start", "end"] });
  for (const side of ["east", "west"] as const) addPlainWall(kit, frameOf(NORTH_CORNER, side), { bottom: FOOT, top: WALL_TOP, material: brick });
  addHippedRoof(kit, { base: cornersOf({ x: [NORTH_CORNER.x[0] - 0.4, NORTH_CORNER.x[1] + 0.4], z: [NORTH_CORNER.z[0], 0.5] }), crown: cornersOf({ x: [-3.6, 3.6], z: [-11, -7.4] }), eaves: WALL_TOP, top: RIDGE + 0.1, material: roof });
  addDormerRow(kit, NORTH_CORNER, { side: "south", spots: [-COLUMNS.inner, 0, COLUMNS.inner] });
  addBox(kit, front, stone, { x: front.width / 2, bottom: LEVEL.string, top: LEVEL.string + 0.34, width: front.width, back: -0.05, front: 0.08 });
}
