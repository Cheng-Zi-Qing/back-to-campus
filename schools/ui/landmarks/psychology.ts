import type { BufferGeometry } from "three";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addGlazedWall, evenly } from "../../../src/architecture/glazedWall";
import type { GlazedOpening } from "../../../src/architecture/glazedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addStepRail } from "../../../src/architecture/stepRail";
import { addSunScreen } from "../../../src/architecture/sunScreens";
import type { ScreenedWindow } from "../../../src/architecture/sunScreens";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";
import { EAST_WING_EAST, EAST_WING_NORTH, EAST_WING_SOUTH, FLARED_WINDOWS, ROOF, SOFFIT, WEST_WING_EAST, WEST_WING_SOUTH } from "./psychologyWindows";
import { addSpence, spenceWall } from "./spenceLaboratories";

export const PSYCHOLOGY_ID = 116418644;
const TILE = "charcoalTile";
const CONCRETE = "formedConcrete";
const WHITE = "paleMetal";
const FOOT = -12;

const EAST_WING = { x: [440, 485], z: [-38.3, -26.6] } as const satisfies Plot;
const WEST_WING = { x: [427.4, 472.5], z: [-26.6, -16.5] } as const satisfies Plot;
const EAST_BASE = { x: [440.2, 484.9], z: [-43.1, -26.7] } as const satisfies Plot;
export const WEST_BASE = { x: [420.3, 468.5], z: [-26.6, -18.6] } as const satisfies Plot;
const STAIR_BASE = { x: [468.5, 472.4], z: [-26.6, -16.6] } as const satisfies Plot;
const LINK = { x: [420.3, 440], z: [-30.9, -26.6] } as const satisfies Plot;
const LINK_SOUTH: Plot = { x: [420.3, 427.4], z: [-26.6, -20.5] };
const LINK_ROOF = 8.6;
const PENTHOUSE: Plot = { x: [457.8, 464.8], z: [-35.8, -26.9] };
const GLAZING = { frameMaterial: WHITE, depth: 0.25 } as const;

const ENTRANCE = { floor: -6, south: -14, x: [420.3, 442.4], steps: 7, tread: 0.34, foot: -7.75 } as const;
const STEPS_END = ENTRANCE.x[1] + ENTRANCE.steps * ENTRANCE.tread;
const RAMP = { x: [399, ENTRANCE.x[0]], z: [-16.4, ENTRANCE.south], foot: -6.3 } as const;
const RAMP_MIDDLE = (RAMP.z[0] + RAMP.z[1]) / 2;
const LANDING_MIDDLE = -16.2;
const SCREEN_FROM = 414;
const DOORS = { x: [435.85, 437.35, 438.85], width: 1.05, frame: 5.2, top: -3.55 } as const;
export const psychologyDecks: readonly Deck[] = [
  { points: [{ x: RAMP.x[0], y: RAMP.foot, z: RAMP_MIDDLE }, { x: RAMP.x[1] + 0.5, y: ENTRANCE.floor, z: RAMP_MIDDLE }], width: RAMP.z[1] - RAMP.z[0], kind: "path" },
  { points: [{ x: ENTRANCE.x[0], y: ENTRANCE.floor, z: LANDING_MIDDLE }, { x: ENTRANCE.x[1], y: ENTRANCE.floor, z: LANDING_MIDDLE }, { x: STEPS_END, y: ENTRANCE.foot, z: LANDING_MIDDLE }], width: 4.4, kind: "path" },
];
const GUARD: Plot = { x: [RAMP.x[0], STEPS_END], z: [ENTRANCE.south - 0.1, ENTRANCE.south] };
const COLUMNS = evenly({ count: 7, start: 427.9, pitch: 6.28 });
const COLUMN = { width: 0.8, z: [-17.5, -16.9] } as const;

export const psychologyWalls: readonly Ring[] = [
  spenceWall, ...[EAST_BASE, WEST_BASE, STAIR_BASE, LINK, GUARD].map(ringOf),
  ...COLUMNS.map((x) => ringOf({ x: [x - COLUMN.width / 2, x + COLUMN.width / 2], z: COLUMN.z })),
];

export function buildPsychology(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addUpperWings(kit);
  addLowerFloors(kit);
  addLink(kit);
  addEntrance(kit);
  addSpence(kit);
  return kit.build();
}

function addScreenedWall(kit: Kit, frame: FacadeFrame, { flat, flared = [] }: Readonly<{ flat: readonly ScreenedWindow[]; flared?: readonly ScreenedWindow[] }>): void {
  const glazing = [...flat, ...flared].map(({ from, to, bottom, height }): GlazedOpening => ({
    opening: { x: (from + to) / 2, bottom, width: to - from, height }, columns: Math.max(1, Math.round((to - from) / 1.1)), rows: Math.max(1, Math.round(height / 2)),
  }));
  addGlazedWall(kit, frame, { foot: SOFFIT, top: ROOF, wall: TILE, ...GLAZING, glazing });
  const screenOf = ({ from, to, bottom, screen }: ScreenedWindow, foot: number) => ({ x: (from + to) / 2, width: to - from, bottom: bottom + foot, height: Math.min(screen, ROOF - 0.15 - bottom - foot) });
  const look = { slat: "zincPanel", backing: "door", edge: WHITE } as const;
  for (const window of flat) addSunScreen(kit, frame, { opening: screenOf(window, window.height), ...look });
  for (const window of flared) addSunScreen(kit, frame, { opening: screenOf(window, window.height - 0.35), ...look, flare: 0.55 });
}

function addUpperWings(kit: Kit): void {
  const roof = { foot: SOFFIT, top: ROOF, drop: 0.6, wall: TILE, coping: WHITE } as const;
  addParapetBlock(kit, { plot: EAST_WING, ...roof, ownWalls: ["north", "east", "south"] });
  addScreenedWall(kit, frameOf(EAST_WING, "north"), { flat: EAST_WING_NORTH });
  addScreenedWall(kit, frameOf(EAST_WING, "east"), { flat: EAST_WING_EAST });
  addScreenedWall(kit, frameOf({ x: [WEST_WING.x[1], EAST_WING.x[1]], z: EAST_WING.z }, "south"), { flat: EAST_WING_SOUTH });
  addParapetBlock(kit, { plot: WEST_WING, ...roof, ownWalls: ["south", "east"] });
  addScreenedWall(kit, frameOf(WEST_WING, "south"), { flat: WEST_WING_SOUTH, flared: FLARED_WINDOWS });
  addScreenedWall(kit, frameOf(WEST_WING, "east"), { flat: WEST_WING_EAST });
  addPlane(kit, { outline: cornersOf({ x: WEST_WING.x, z: [WEST_BASE.z[1] - 0.1, WEST_WING.z[1]] }), height: SOFFIT, material: WHITE, facing: "down" });
  addParapetBlock(kit, { plot: PENTHOUSE, foot: 12, top: 16.1, drop: 0.2, wall: "zincPanel", coping: WHITE });
}

const LOADING_DOORS = [21.5, 25.5] as const;

function addLowerFloors(kit: Kit): void {
  addParapetBlock(kit, { plot: EAST_BASE, foot: FOOT, top: -3, drop: 0.2, wall: CONCRETE, coping: CONCRETE, ownWalls: ["north", "east", "south"] });
  const north = frameOf(EAST_BASE, "north");
  const slots = evenly({ count: 4, start: 1.1, pitch: 4.75 }).map((distance): GlazedOpening => ({ opening: { x: north.width - distance, bottom: -7.3, width: 1.4, height: 4.1 }, columns: 1, rows: 2 }));
  addGlazedWall(kit, north, { foot: FOOT, top: -3.1, wall: CONCRETE, frameMaterial: "door", depth: 0.25, glazing: slots });
  for (const x of LOADING_DOORS) addBox(kit, north, "door", { x, bottom: -9, top: -4.4, width: 3.2, back: 0, front: 0.05 });
  addGlazedWall(kit, frameOf(EAST_BASE, "east"), { foot: FOOT, top: -3.1, wall: CONCRETE, ...GLAZING, glazing: [{ opening: { x: 3.05, bottom: -9.1, width: 6, height: 5.6 }, columns: 5, rows: 2 }] });
  addPlaza(kit, frameOf({ x: [STAIR_BASE.x[1], EAST_BASE.x[1]], z: EAST_BASE.z }, "south"));
  const south = frameOf(WEST_BASE, "south");
  const inside = (x: number): number => x - WEST_BASE.x[0];
  addGlazedWall(kit, south, { foot: FOOT, top: SOFFIT, wall: CONCRETE, frameMaterial: "steel", depth: 0.2, glazing: [
    { opening: { x: inside(433.95), bottom: ENTRANCE.floor, width: 13, height: 2.55 }, columns: 9, rows: 1 },
    { opening: { x: inside(454.5), bottom: ENTRANCE.floor, width: 27.2, height: 2.45 }, columns: 17, rows: 1 },
  ] });
  addWestDoors(kit, south);
  for (const [side, width, columns] of [["south", 3.8, 3], ["east", 6.5, 5]] as const) {
    addGlazedWall(kit, frameOf(STAIR_BASE, side), { foot: FOOT, top: SOFFIT, wall: CONCRETE, ...GLAZING, glazing: [{ opening: { x: width / 2 + 0.05, bottom: -7.9, width, height: 4.4 }, columns, rows: 3 }] });
  }
  addPlainWall(kit, frameOf(STAIR_BASE, "west"), { bottom: FOOT, top: SOFFIT, material: CONCRETE });
}

function addPlaza(kit: Kit, frame: FacadeFrame): void {
  addPlainWall(kit, frame, { bottom: FOOT, top: -9, material: CONCRETE });
  addCurtain(kit, frame, { left: 0, right: frame.width, bottom: -9, top: SOFFIT, columns: 12, rows: 2, frameMaterial: WHITE });
  addBox(kit, frame, WHITE, { x: frame.width / 2, bottom: -6.1, top: -5.95, width: frame.width, back: 0, front: 1.7 });
  for (const x of evenly({ count: 12, start: 0.5, pitch: 1.04 })) addBox(kit, frame, WHITE, { x, bottom: -5.95, top: SOFFIT, width: 0.07, back: 0, front: 0.45 });
  addGlassDoors(kit, frame, { x: 1.6, floor: -8.8 });
}

function addLink(kit: Kit): void {
  const north = frameOf(LINK, "north");
  addPlainWall(kit, north, { bottom: FOOT, top: -6, material: CONCRETE });
  addCurtain(kit, north, { left: 0, right: north.width, bottom: -6, top: LINK_ROOF, columns: 13, rows: 8, frameMaterial: WHITE });
  addPlane(kit, { outline: cornersOf(LINK), height: LINK_ROOF, material: "roof", facing: "up" });
  addBox(kit, north, WHITE, { x: north.width / 2, bottom: LINK_ROOF - 0.1, top: LINK_ROOF + 0.9, width: north.width, back: -0.12, front: 0 });
  const upper = frameOf({ x: LINK.x, z: [LINK.z[1] - 0.2, LINK.z[1]] }, "north");
  addCurtain(kit, upper, { left: 0, right: upper.width, bottom: LINK_ROOF, top: ROOF - 0.5, columns: 13, rows: 2, frameMaterial: WHITE });
  const south = frameOf(LINK_SOUTH, "south");
  addCurtain(kit, south, { left: 0, right: south.width, bottom: SOFFIT, top: ROOF - 0.5, columns: 5, rows: 5, frameMaterial: WHITE });
  addPlane(kit, { outline: cornersOf({ x: LINK_SOUTH.x, z: [LINK_SOUTH.z[0], WEST_BASE.z[1]] }), height: SOFFIT, material: "roof", facing: "up" });
  addPlane(kit, { outline: cornersOf({ x: LINK.x, z: [LINK.z[1] - 0.3, LINK_SOUTH.z[1] + 0.1] }), height: ROOF - 0.45, material: "roof", facing: "up" });
}

function addWestDoors(kit: Kit, frame: FacadeFrame): void {
  const middle = DOORS.x[1] - WEST_BASE.x[0];
  addBox(kit, frame, WHITE, { x: middle, bottom: DOORS.top - 0.3, top: DOORS.top, width: DOORS.frame, back: 0, front: 0.12 });
  for (const side of [-1, 1]) addBox(kit, frame, WHITE, { x: middle + side * (DOORS.frame / 2 - 0.07), bottom: ENTRANCE.floor, top: DOORS.top, width: 0.14, back: 0, front: 0.12 });
  for (const x of DOORS.x) addGlassDoor(kit, frame, x - WEST_BASE.x[0]);
}

function addGlassDoor(kit: Kit, frame: FacadeFrame, x: number): void {
  const [bottom, top] = [ENTRANCE.floor + 0.02, ENTRANCE.floor + 2.15];
  addBox(kit, frame, "glass", { x, bottom, top, width: DOORS.width, back: 0, front: 0.06 });
  for (const side of [-1, 1]) addBox(kit, frame, WHITE, { x: x + side * (DOORS.width / 2 - 0.06), bottom, top, width: 0.12, back: 0, front: 0.1 });
  for (const [from, to] of [[bottom, bottom + 0.25], [bottom + 0.95, bottom + 1.05], [top - 0.12, top]] as const) addBox(kit, frame, WHITE, { x, bottom: from, top: to, width: DOORS.width, back: 0, front: 0.1 });
}

function addEntrance(kit: Kit): void {
  const landing: Plot = { x: ENTRANCE.x, z: [WEST_BASE.z[1], ENTRANCE.south] };
  addParapetBlock(kit, { plot: landing, foot: FOOT, top: ENTRANCE.floor - 0.02, drop: 0.01, wall: CONCRETE, coping: CONCRETE });
  addPlane(kit, { outline: cornersOf(landing), height: ENTRANCE.floor, material: CONCRETE, facing: "up" });
  addSteps(kit, landing);
  addRamp(kit);
  addScreen(kit);
  const face = frameOf(WEST_WING, "south");
  for (const x of COLUMNS) addBox(kit, face, CONCRETE, { x: x - WEST_WING.x[0], bottom: FOOT, top: SOFFIT, width: COLUMN.width, back: COLUMN.z[0] - WEST_WING.z[1], front: COLUMN.z[1] - WEST_WING.z[1] });
}

function addSteps(kit: Kit, landing: Plot): void {
  const drop = (ENTRANCE.floor - ENTRANCE.foot) / ENTRANCE.steps;
  for (let step = 0; step < ENTRANCE.steps - 1; step++) {
    const plot: Plot = { x: [ENTRANCE.x[1] + step * ENTRANCE.tread, ENTRANCE.x[1] + (step + 1) * ENTRANCE.tread], z: landing.z };
    const top = ENTRANCE.floor - (step + 1) * drop;
    for (const side of ["south", "east"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top, material: CONCRETE });
    addPlane(kit, { outline: cornersOf(plot), height: top, material: CONCRETE, facing: "up" });
  }
  const east = frameOf(landing, "east");
  for (const x of [1.4, east.width - 0.3]) addStepRail(kit, east, { x, floor: ENTRANCE.floor, run: [0, ENTRANCE.steps * ENTRANCE.tread], drop: ENTRANCE.floor - ENTRANCE.foot, high: 0.95, material: "steel" });
}

const rampHeight = (x: number): number => RAMP.foot + (ENTRANCE.floor - RAMP.foot) * Math.min((x - RAMP.x[0]) / (RAMP.x[1] - RAMP.x[0]), 1);

function addRamp(kit: Kit): void {
  const slabs = 24;
  const long = (RAMP.x[1] - RAMP.x[0]) / slabs;
  for (let slab = 0; slab < slabs; slab++) {
    const from = RAMP.x[0] + slab * long;
    const plot: Plot = { x: [from, from + long], z: RAMP.z };
    const top = rampHeight(from + long / 2);
    addPlane(kit, { outline: cornersOf(plot), height: top, material: CONCRETE, facing: "up" });
    for (const side of ["south", "west"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top, material: CONCRETE });
  }
}

function addScreen(kit: Kit): void {
  const guard = frameOf(GUARD, "south");
  const local = (x: number): number => x - GUARD.x[0];
  for (const x of evenly({ count: 11, start: RAMP.x[0] + 0.65, pitch: 1.3 })) {
    const floor = rampHeight(x);
    addBox(kit, guard, "perforatedSteel", { x: local(x), bottom: floor + 0.1, top: floor + 0.95, width: 1.26, back: -0.05, front: 0 });
    addBox(kit, guard, "steel", { x: local(x), bottom: floor + 0.95, top: floor + 1, width: 1.3, back: -0.07, front: 0.02 });
  }
  const panels = 31;
  const wide = (GUARD.x[1] - SCREEN_FROM) / panels;
  for (const x of evenly({ count: panels, start: SCREEN_FROM + wide / 2, pitch: wide })) {
    addBox(kit, guard, "perforatedSteel", { x: local(x), bottom: ENTRANCE.foot - 0.1, top: ENTRANCE.floor + 1, width: wide - 0.04, back: 0.04, front: 0.08 });
    addBox(kit, guard, "steel", { x: local(x), bottom: ENTRANCE.floor - 0.06, top: ENTRANCE.floor, width: wide, back: 0.02, front: 0.1 });
  }
}
