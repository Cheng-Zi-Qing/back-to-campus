import type { BufferGeometry } from "three";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addGlazedWall, evenly } from "../../../src/architecture/glazedWall";
import type { GlazedOpening } from "../../../src/architecture/glazedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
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

const ENTRANCE = { floor: -6.95, z: -14.6, x: [421, 441], steps: 4, tread: 0.4, foot: -7.6 } as const;
const STEPS_END = ENTRANCE.x[1] + ENTRANCE.steps * ENTRANCE.tread;
export const psychologyDecks: readonly Deck[] = [{
  points: [{ x: 419, y: -6.85, z: -16.6 }, { x: ENTRANCE.x[0], y: ENTRANCE.floor, z: -16.6 }, { x: ENTRANCE.x[1], y: ENTRANCE.floor, z: -16.6 }, { x: STEPS_END, y: ENTRANCE.foot, z: -16.6 }],
  width: 4, kind: "path",
}];
const GUARD: Plot = { x: [421, 436.5], z: [-14.7, -14.6] };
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
    { opening: { x: inside(432.6), bottom: ENTRANCE.floor, width: 10, height: 3.4 }, columns: 7, rows: 1 },
    { opening: { x: inside(453.1), bottom: -5.8, width: 30, height: 2.25 }, columns: 18, rows: 1 },
  ] });
  for (const x of [431.5, 434]) addGlassDoors(kit, south, { x: inside(x), floor: ENTRANCE.floor });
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

function addEntrance(kit: Kit): void {
  const landing: Plot = { x: ENTRANCE.x, z: [WEST_BASE.z[1], ENTRANCE.z] };
  addParapetBlock(kit, { plot: landing, foot: FOOT, top: ENTRANCE.floor - 0.02, drop: 0.01, wall: CONCRETE, coping: CONCRETE });
  addPlane(kit, { outline: cornersOf(landing), height: ENTRANCE.floor, material: CONCRETE, facing: "up" });
  const drop = (ENTRANCE.floor - ENTRANCE.foot) / ENTRANCE.steps;
  for (let step = 0; step < ENTRANCE.steps - 1; step++) {
    const plot: Plot = { x: [ENTRANCE.x[1] + step * ENTRANCE.tread, ENTRANCE.x[1] + (step + 1) * ENTRANCE.tread], z: landing.z };
    const top = ENTRANCE.floor - (step + 1) * drop;
    for (const side of ["south", "east"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top, material: CONCRETE });
    addPlane(kit, { outline: cornersOf(plot), height: top, material: CONCRETE, facing: "up" });
  }
  const guard = frameOf(GUARD, "south");
  addBox(kit, guard, "perforatedSteel", { x: guard.width / 2, bottom: ENTRANCE.floor - 0.3, top: ENTRANCE.floor + 1.1, width: guard.width, back: -0.05, front: 0 });
  const face = frameOf(WEST_WING, "south");
  for (const x of COLUMNS) addBox(kit, face, CONCRETE, { x: x - WEST_WING.x[0], bottom: FOOT, top: SOFFIT, width: COLUMN.width, back: COLUMN.z[0] - WEST_WING.z[1], front: COLUMN.z[1] - WEST_WING.z[1] });
}
