import type { BufferGeometry } from "three";
import { addLoft } from "../../../src/architecture/collegiateGothic";
import { addBox, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { LowArch } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { createTurnedSite } from "../../../src/architecture/turnedSite";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

export const HYDRAULICS_ID = 99435867;
const BRICK = "redBrick";
const STONE = "castStone";
const CONCRETE = "boardConcrete";
const RIVERBED = -21;
const FOOT = -12.8;
const SIDES: readonly Side[] = ["north", "east", "south", "west"];

const SITE = createTurnedSite({ center: { x: -435.3, z: 455 }, turn: 0.2142 });
const TOWER = { x: [-6.75, 6.75], z: [-6.2, 7.6] } as const satisfies Plot;
const NORTH_WING = { x: [-4.45, 4.83], z: [-24.3, -6.2] } as const satisfies Plot;
const SOUTH_WING = { x: [-4.7, 6.55], z: [7.6, 25.7] } as const satisfies Plot;
const PENTHOUSE = { x: [-5.5, 4.5], z: [-4.1, 6.8] } as const satisfies Plot;
const NORTH_STAIR = { x: [-6.7, -4.45], z: [-21.4, -16.6] } as const satisfies Plot;
const SOUTH_STAIR = { x: [-5.7, -4.7], z: [18.5, 22.3] } as const satisfies Plot;
const GATEHOUSE = { x: [-5, 0.9], z: [-30.6, -24.3] } as const satisfies Plot;

export const hydraulicsWalls: readonly Ring[] = [TOWER, NORTH_WING, SOUTH_WING, NORTH_STAIR, SOUTH_STAIR, GATEHOUSE].map((plot) => SITE.ringAt(ringOf(plot)));

export function buildHydraulicsLaboratory(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>(new Set<FacadeMaterial>([CONCRETE]));
  addWings(kit);
  addTower(kit);
  addPenthouse(kit);
  addGatehouse(kit);
  addConcreteBase(kit);
  addStreetDoor(kit);
  return SITE.place(kit.build());
}

const WING_TOP = -0.7;
const ARCH_FLOOR = -5.15;
const WING_BAY = 1.72;
const END_BAY = 3.75;
const WING_ROWS = [{ bottom: -12.5, height: 2.8 }, { bottom: -8.55, height: 2.5 }] as const;
const WING_WINDOW = 0.82;

type WingFace = Readonly<{ count: number; hasEndBays: boolean }>;

function addWings(kit: Kit): void {
  for (const [plot, end] of [[NORTH_WING, "north"], [SOUTH_WING, "south"]] as const) {
    addParapetBlock(kit, { plot, foot: FOOT, top: WING_TOP, drop: 0.7, wall: BRICK, coping: STONE, ownWalls: SIDES });
    for (const side of ["east", "west"] as const) addWingFace(kit, frameOf(plot, side), { count: 6, hasEndBays: true });
    addWingFace(kit, frameOf(plot, end), { count: 4, hasEndBays: false });
  }
  for (const plot of [NORTH_STAIR, SOUTH_STAIR]) addParapetBlock(kit, { plot, foot: -14.6, top: WING_TOP + 0.2, drop: 0.5, wall: BRICK, coping: STONE });
}

function addWingFace(kit: Kit, frame: FacadeFrame, { count, hasEndBays }: WingFace): void {
  const middle = frame.width / 2;
  const centers = Array.from({ length: count }, (_, index) => middle + (index - (count - 1) / 2) * WING_BAY);
  const ends = hasEndBays ? [END_BAY / 2, frame.width - END_BAY / 2] : [];
  const tall = centers.flatMap((x) => WING_ROWS.map(({ bottom, height }): WindowSpot => ({ opening: { x, bottom, width: WING_WINDOW, height }, panes: [2, 4] })));
  const slits = ends.flatMap((x) => [-0.42, 0.42].map((aside): WindowSpot => ({ opening: { x: x + aside, bottom: -12.5, width: 0.32, height: 6.4 }, panes: [1, 6] })));
  addWindowedWall(kit, frame, { foot: FOOT, top: ARCH_FLOOR, wall: BRICK, trim: BRICK, windows: [...tall, ...slits] });
  const arch = (x: number, width: number): LowArch => ({ x, width, sill: -4.85, springing: -3.35, rise: width / 2, panes: [2, 4], crown: "round" });
  addLowArchWall(kit, frame, { bottom: ARCH_FLOOR, top: WING_TOP - 0.1, depth: 0.4, wall: BRICK, trim: BRICK, arches: [...centers.map((x) => arch(x, WING_WINDOW)), ...ends.map((x) => arch(x, 0.95))] });
  const span = count * WING_BAY + 0.2;
  for (const x of centers) addBox(kit, frame, STONE, { x, bottom: -9.6, top: -8.65, width: WING_WINDOW, back: 0, front: 0.03 });
  addBox(kit, frame, STONE, { x: middle, bottom: ARCH_FLOOR + 0.05, top: -4.87, width: span, back: 0, front: 0.09 });
  addBox(kit, frame, STONE, { x: middle, bottom: FOOT - 0.05, top: FOOT + 0.18, width: frame.width, back: 0, front: 0.12 });
  addBox(kit, frame, BRICK, { x: middle, bottom: -1.35, top: WING_TOP - 0.1, width: span, back: 0, front: 0.1 });
  const corbels = Math.round(span / 0.5);
  for (let index = 0; index < corbels; index++) addBox(kit, frame, BRICK, { x: middle - span / 2 + (index + 0.5) * (span / corbels), bottom: -1.6, top: -1.35, width: 0.2, back: 0, front: 0.1 });
  for (const x of ends) {
    addBox(kit, frame, BRICK, { x, bottom: WING_TOP - 0.1, top: WING_TOP + 0.3, width: END_BAY, back: -0.4, front: 0 });
    addBox(kit, frame, STONE, { x, bottom: WING_TOP + 0.3, top: WING_TOP + 0.4, width: END_BAY + 0.1, back: -0.45, front: 0.05 });
  }
}

const TOWER_TOP = 6.5;
const TOP_FLOOR = 1.6;
const TOWER_ROWS = [{ bottom: -12.55, height: 2.75 }, { bottom: -8.65, height: 2.4 }, { bottom: -5.1, height: 2.4 }, { bottom: -0.8, height: 1.9 }] as const;
const TOWER_COLUMNS = [{ aside: -5.05, width: 0.8 }, { aside: -2.35, width: 0.85 }, { aside: 0, width: 1.4 }, { aside: 2.35, width: 0.85 }, { aside: 5.05, width: 0.8 }] as const;
const CENTRE = TOWER_COLUMNS.slice(1, 4);
const FINS = [-3.05, -1.62, -1.02, 1.02, 1.62, 3.05] as const;
const PALE_PANELS = [{ bottom: -9.72, top: -8.75 }, { bottom: -6.2, top: -5.2 }, { bottom: 1.15, top: 1.85 }] as const;

function addTower(kit: Kit): void {
  addParapetBlock(kit, { plot: TOWER, foot: FOOT, top: TOWER_TOP, drop: 0.8, wall: BRICK, coping: STONE, ownWalls: SIDES });
  for (const side of SIDES) addTowerFace(kit, frameOf(TOWER, side), side === "east" || side === "west" ? 0 : 3);
}

function addTowerFace(kit: Kit, frame: FacadeFrame, lowestRow: number): void {
  const middle = frame.width / 2;
  const windows = TOWER_ROWS.slice(lowestRow).flatMap(({ bottom, height }) => TOWER_COLUMNS.map(({ aside, width }): WindowSpot => ({ opening: { x: middle + aside, bottom, width, height }, panes: [width > 1 ? 4 : 2, 4] })));
  addWindowedWall(kit, frame, { foot: FOOT, top: TOP_FLOOR, wall: BRICK, trim: BRICK, windows });
  const arches = TOWER_COLUMNS.map(({ aside, width }): LowArch => ({ x: middle + aside, width, sill: 1.9, springing: 3.55, rise: 0.35, panes: [width > 1 ? 4 : 2, 4] }));
  addLowArchWall(kit, frame, { bottom: TOP_FLOOR, top: TOWER_TOP - 0.1, depth: 0.4, wall: BRICK, trim: BRICK, arches });
  const low = lowestRow === 0 ? FOOT : WING_TOP;
  for (const { bottom, top } of PALE_PANELS.filter((panel) => panel.bottom > low)) for (const { aside, width } of CENTRE) addBox(kit, frame, STONE, { x: middle + aside, bottom, top, width, back: 0, front: 0.03 });
  for (const aside of FINS) addBox(kit, frame, BRICK, { x: middle + aside, bottom: low, top: TOWER_TOP + 0.45, width: 0.26, back: -0.2, front: 0.32 });
  for (const { aside, width } of CENTRE) addPiercedBrick(kit, frame, { x: middle + aside, width: width - 0.1 });
  for (const side of [-1, 1]) {
    const x = middle + side * (middle - 1.75);
    addBox(kit, frame, BRICK, { x, bottom: TOWER_TOP - 0.1, top: TOWER_TOP + 0.45, width: 2, back: -0.5, front: 0.08 });
    addBox(kit, frame, STONE, { x, bottom: TOWER_TOP + 0.45, top: TOWER_TOP + 0.6, width: 2.1, back: -0.55, front: 0.13 });
  }
  if (lowestRow === 0) addBox(kit, frame, STONE, { x: middle, bottom: FOOT - 0.05, top: FOOT + 0.18, width: frame.width, back: 0, front: 0.12 });
}

const STUD = { size: 0.16, step: 0.3, bottom: 4.35, rows: 6 } as const;

function addPiercedBrick(kit: Kit, frame: FacadeFrame, { x, width }: Readonly<{ x: number; width: number }>): void {
  const across = Math.floor(width / STUD.step);
  for (let row = 0; row < STUD.rows; row++) {
    for (let index = 0; index < across; index++) {
      const shift = (row % 2) * (STUD.step / 2);
      const bottom = STUD.bottom + row * STUD.step;
      addBox(kit, frame, BRICK, { x: x - (across * STUD.step) / 2 + STUD.step / 4 + index * STUD.step + shift, bottom, top: bottom + STUD.size, width: STUD.size, back: 0, front: 0.09 });
    }
  }
}

const PENTHOUSE_TOP = 9.1;

function addPenthouse(kit: Kit): void {
  addParapetBlock(kit, { plot: PENTHOUSE, foot: TOWER_TOP - 0.9, top: PENTHOUSE_TOP, drop: 0.4, wall: BRICK, coping: "paleMetal" });
  for (const side of SIDES) {
    const frame = frameOf(PENTHOUSE, side);
    for (const share of [0.22, 0.78]) {
      const x = share * frame.width;
      addBox(kit, frame, "darkRoof", { x, bottom: TOWER_TOP + 0.4, top: PENTHOUSE_TOP - 0.25, width: 1.9, back: 0, front: 0.02 });
      for (let y = TOWER_TOP + 0.45; y < PENTHOUSE_TOP - 0.35; y += 0.16) addBox(kit, frame, "darkRoof", { x, bottom: y, top: y + 0.06, width: 1.9, back: 0, front: 0.09 });
    }
  }
  addBox(kit, frameOf(PENTHOUSE, "east"), "steel", { x: 2.5, bottom: PENTHOUSE_TOP, top: PENTHOUSE_TOP + 3, width: 0.07, back: -0.6, front: -0.53 });
}

const GATEHOUSE_TOP = -7.5;

function addGatehouse(kit: Kit): void {
  addParapetBlock(kit, { plot: GATEHOUSE, foot: FOOT, top: GATEHOUSE_TOP, drop: 0.4, wall: BRICK, coping: STONE, ownWalls: ["east"] });
  const frame = frameOf(GATEHOUSE, "east");
  addLowArchWall(kit, frame, { bottom: FOOT, top: GATEHOUSE_TOP - 0.1, depth: 0.4, wall: BRICK, trim: BRICK, arches: [{ x: frame.width / 2, width: 2.9, sill: -12.1, springing: -10.2, rise: 0.5, panes: [6, 4] }] });
  for (const x of [0.75, frame.width - 0.75]) {
    addBox(kit, frame, BRICK, { x, bottom: FOOT, top: GATEHOUSE_TOP + 0.1, width: 1.5, back: 0, front: 0.25 });
    addBox(kit, frame, STONE, { x, bottom: GATEHOUSE_TOP + 0.1, top: GATEHOUSE_TOP + 0.25, width: 1.6, back: -0.4, front: 0.3 });
  }
  addBox(kit, frame, STONE, { x: frame.width / 2, bottom: FOOT - 0.05, top: FOOT + 0.18, width: frame.width, back: 0, front: 0.12 });
}

const BATTER = { top: 0.2, foot: 1.6, side: 0.9, street: 0.1 } as const;
const BASE_TOP = -12.85;
const spread = ({ x: [west, east], z: [north, south] }: Plot, river: number, ends: number): Plot => ({ x: [west - BATTER.street, east + river], z: [north - ends, south + ends] });
const batterAt = (y: number): number => BATTER.top + ((BASE_TOP - y) / (BASE_TOP - RIVERBED)) * (BATTER.foot - BATTER.top);

function addConcreteBase(kit: Kit): void {
  for (const plot of [NORTH_WING, TOWER, SOUTH_WING, GATEHOUSE]) {
    addLoft(kit, { lower: cornersOf(spread(plot, BATTER.foot, BATTER.side)), upper: cornersOf(spread(plot, BATTER.top, 0.15)), bottom: RIVERBED, top: BASE_TOP, material: CONCRETE });
  }
  for (const [plot, count] of [[SOUTH_WING, 5], [TOWER, 4], [NORTH_WING, 3]] as const) addHatches(kit, frameOf(plot, "east"), { count, from: plot === NORTH_WING ? 9.5 : 1.5 });
  const south = frameOf(SOUTH_WING, "east");
  for (let index = 0; index < 6; index++) {
    addBox(kit, south, "darkRoof", { x: south.width / 2 + (index - 2.5) * WING_BAY, bottom: -14.7, top: -13.4, width: 0.75, back: 0, front: batterAt(-13.4) + 0.12 });
  }
}

function addHatches(kit: Kit, frame: FacadeFrame, { count, from }: Readonly<{ count: number; from: number }>): void {
  const [bottom, top] = [-16.9, -15.85];
  for (let index = 0; index < count; index++) addBox(kit, frame, "paleMetal", { x: from + index * 3.3, bottom, top, width: 1.1, back: 0, front: batterAt(bottom) + 0.05 });
}

const STREET_LEVEL = -13.7;

function addStreetDoor(kit: Kit): void {
  const frame = frameOf(TOWER, "west");
  const x = frame.width / 2;
  addPlainWall(kit, frameOf({ x: [TOWER.x[0] - 0.3, TOWER.x[0]], z: [-1.1, 2.5] }, "west"), { bottom: FOOT, top: -9.3, material: STONE });
  const porch = frameOf({ x: [TOWER.x[0] - 0.36, TOWER.x[0]], z: [-1.1, 2.5] }, "west");
  addGlassDoors(kit, porch, { x: porch.width / 2, floor: FOOT + 0.05 });
  addBox(kit, frame, STONE, { x, bottom: -9.3, top: -9, width: 4, back: 0, front: 0.5 });
  for (let step = 0; step < 5; step++) addBox(kit, frame, CONCRETE, { x, bottom: STREET_LEVEL - 0.8, top: FOOT - step * 0.18, width: 3.6, back: 0, front: 1.4 + step * 0.35 });
}
