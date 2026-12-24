import type { BufferGeometry } from "three";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side, WindowRow } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import type { Opening, PlanPoint } from "../../../src/architecture/parts";
import { addArchedPortal, addDentilCornice, addGablePeak, addHalfRoundWindow, addRidgeRoof, addRoundTower, addStoneWall, addStringCourse, towerOutline } from "../../../src/architecture/romanesque";
import type { RoundTower } from "../../../src/architecture/romanesque";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";
import { addCourthouseTower } from "./courthouseTower";

export const COURTHOUSE_ID = 171734715;

const MIDDLE = { x: 70.3, z: 582.3 } as const;
const FOOT = -1.2;
const EAVES = 12.4;
const BODY: Plot = { x: [58.2, 82], z: [565.9, 599.2] };
const PAVILION: Plot = { x: [64.2, 76.4], z: [565.2, 599.9] };
const BASEMENT: WindowRow = { sill: 0.95, height: 1.4 };
const FIRST: WindowRow = { sill: 3.7, height: 2.8 };
const SECOND: WindowRow = { sill: 8.3, height: 2.8 };
const ROWS = [BASEMENT, FIRST, SECOND] as const;
const COURSES = [2.9, 7.6] as const;

const TOWER_ROWS: readonly WindowRow[] = [{ sill: 3.7, height: 2.9 }, { sill: 8.5, height: 2.9 }];
const EAST_TOWERS: readonly RoundTower[] = [576.6, 587.8].map((z) => ({ center: { x: 83.3, z }, radius: 3.25, foot: FOOT, eaves: 14, peak: 18, windowTurns: [-80, -40, 0, 40, 80], rows: TOWER_ROWS, hasArches: true, finial: 1.1 }));
const WEST_TOWERS: readonly RoundTower[] = [576.6, 587.6].map((z) => ({ center: { x: 57.3, z }, radius: 3.25, foot: FOOT, eaves: EAVES, peak: 14.8, windowTurns: [100, 140, 180, 220, 260], rows: [FIRST, SECOND], hasArches: false, finial: 0 }));

const ENTRANCE: Plot = { x: [74, 83.7], z: [579.5, 585] };
const ENTRANCE_FLOOR = 1.5;
const ENTRANCE_GABLE = { base: 16.2, peak: 20.8 } as const;
const PORTAL = { bottom: FOOT, top: 7.9, floor: ENTRANCE_FLOOR, springing: 3.8, radius: 2, ringWidth: 0.7, depth: 0.9 } as const;
const LANDING = { x: [83.7, 88.2], z: [577.4, 587.2] } as const;
const STEPS = { count: 5, tread: 0.36, rise: 0.2 } as const;
const WEST_BAY: Plot = { x: [56, 70], z: [577.8, 586.6] };
const ANNEX: Plot = { x: [50.6, 57], z: [574.8, 587.6] };
const ANNEX_TOP = 3.75;

const plotRing = ({ x: [west, east], z: [north, south] }: Plot): Ring => [[west, north], [east, north], [east, south], [west, south]];
const towerRing = ({ center, radius }: RoundTower): Ring => towerOutline(center, radius).map(({ x, z }) => [x, z] as const);
export const courthouseWalls: readonly Ring[] = [...[BODY, PAVILION, ENTRANCE, WEST_BAY, ANNEX].map(plotRing), ...[...EAST_TOWERS, ...WEST_TOWERS].map(towerRing)];
const STEP_FOOT = LANDING.x[1] + STEPS.count * STEPS.tread;
export const courthouseDecks: readonly Deck[] = [
  { points: [{ x: STEP_FOOT, y: 0.5, z: MIDDLE.z }, { x: LANDING.x[1], y: ENTRANCE_FLOOR, z: MIDDLE.z }, { x: ENTRANCE.x[1], y: ENTRANCE_FLOOR, z: MIDDLE.z }], width: LANDING.z[1] - LANDING.z[0], kind: "path" },
];

export function buildCourthouse(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addBody(kit);
  for (const side of ["north", "south"] as const) addPavilion(kit, side);
  addRoofs(kit);
  for (const tower of [...EAST_TOWERS, ...WEST_TOWERS]) addRoundTower(kit, tower);
  addEntrance(kit);
  addLanding(kit);
  addWestSide(kit);
  addCourthouseTower(kit, MIDDLE);
  return kit.build();
}

const windowsAt = (spots: readonly number[], width: number, rows: readonly WindowRow[] = ROWS): Opening[] => rows.flatMap(({ sill, height }) => spots.map((x) => ({ x, bottom: sill, width, height })));

function addFace(kit: Kit, { plot, side, spots, width }: Readonly<{ plot: Plot; side: Side; spots: readonly number[]; width: number }>): void {
  const frame = frameOf(plot, side);
  addStoneWall(kit, frame, { bottom: FOOT, top: EAVES, openings: windowsAt(spots, width) });
  for (const level of COURSES) addStringCourse(kit, frame, level);
  addDentilCornice(kit, frame, EAVES);
}

function addBody(kit: Kit): void {
  const wings: readonly Plot[] = [{ x: BODY.x, z: [BODY.z[0], 574.6] }, { x: BODY.x, z: [589.8, BODY.z[1]] }];
  for (const plot of wings) {
    for (const side of ["east", "west"] as const) addFace(kit, { plot, side, spots: [1.3, 3, 4.7, 6.4].map((x) => (isMirrored(plot, side) ? 8.7 - x : x) + (isMirrored(plot, side) ? plot.z[1] - plot.z[0] - 8.7 : 0)), width: 1.15 });
  }
  const corners: readonly Plot[] = [{ x: [BODY.x[0], PAVILION.x[0]], z: BODY.z }, { x: [PAVILION.x[1], BODY.x[1]], z: BODY.z }];
  for (const plot of corners) {
    const width = plot.x[1] - plot.x[0];
    for (const side of ["north", "south"] as const) addFace(kit, { plot, side, spots: [width / 2 - 0.85, width / 2 + 0.85], width: 1.05 });
  }
}

const isMirrored = (plot: Plot, side: Side): boolean => (plot.z[0] === BODY.z[0]) === (side === "west");

function addPavilion(kit: Kit, side: "north" | "south"): void {
  const frame = frameOf(PAVILION, side);
  const { width } = frame;
  addStoneWall(kit, frame, { bottom: FOOT, top: EAVES, openings: [...windowsAt([2.6, 5.2, 7, 9.6], 0.95, [FIRST, SECOND]), ...windowsAt([2.6, 9.6], 0.95, [BASEMENT])] });
  for (const level of COURSES) addStringCourse(kit, frame, level);
  addGablePeak(kit, frame, { base: EAVES, peak: 18.9 });
  addHalfRoundWindow(kit, frame, { x: width / 2, bottom: 14.2, radius: 1.05 });
  addBox(kit, frame, "buffTrim", { x: width / 2, bottom: 0.4, top: 3.3, width: 2.9, back: 0, front: 0.2 });
  addGlassDoors(kit, frame, { x: width / 2, floor: 0.45 });
  for (const jog of ["east", "west"] as const) for (const z of [[PAVILION.z[0], BODY.z[0]], [BODY.z[1], PAVILION.z[1]]] as const) addStoneWall(kit, frameOf({ x: PAVILION.x, z }, jog), { bottom: FOOT, top: EAVES, openings: [] });
}

const plan = (x: number, z: number): PlanPoint => ({ x, z });

function addRoofs(kit: Kit): void {
  const out = 0.45;
  const [west, east, north, south] = [BODY.x[0] - out, BODY.x[1] + out, BODY.z[0] - out, BODY.z[1] + out];
  addRidgeRoof(kit, { corners: [plan(west, north), plan(east, north), plan(east, south), plan(west, south)], ridge: [plan(MIDDLE.x, 574.2), plan(MIDDLE.x, 590.9)], eaves: EAVES, peak: 19.4 });
  const [left, right] = PAVILION.x;
  for (const [front, back] of [[PAVILION.z[0] + 0.1, 574.5], [PAVILION.z[1] - 0.1, 590.6]] as const) {
    addRidgeRoof(kit, { corners: [plan(left, front), plan(right, front), plan(right, back), plan(left, back)], ridge: [plan(MIDDLE.x, front), plan(MIDDLE.x, back)], eaves: EAVES, peak: 18.7 });
  }
  const [bayWest, bayEast] = WEST_BAY.x;
  const [bayNorth, baySouth] = WEST_BAY.z;
  addRidgeRoof(kit, { corners: [plan(bayWest - out, baySouth + out), plan(bayWest - out, bayNorth - out), plan(bayEast, bayNorth - out), plan(bayEast, baySouth + out)], ridge: [plan(62, MIDDLE.z), plan(bayEast, MIDDLE.z)], eaves: EAVES, peak: 18 });
  const [gateBack, gateFront] = ENTRANCE.x;
  addRidgeRoof(kit, { corners: [plan(gateFront - 0.2, 578.2), plan(gateFront - 0.2, 586.4), plan(gateBack, 586.4), plan(gateBack, 578.2)], ridge: [plan(gateFront - 0.2, MIDDLE.z), plan(gateBack, MIDDLE.z)], eaves: 14.9, peak: 18.8 });
}

function addEntrance(kit: Kit): void {
  const frame = frameOf(ENTRANCE, "east");
  const middle = frame.width / 2;
  const { base, peak } = ENTRANCE_GABLE;
  addArchedPortal(kit, frame, PORTAL);
  addStoneWall(kit, frame, { bottom: PORTAL.top, top: base, openings: [...[-1.45, 0, 1.45].map((x) => ({ x: middle + x, bottom: 9, width: 1.05, height: 2.7 })), ...[-0.6, 0.6].map((x) => ({ x: middle + x, bottom: 13.7, width: 0.75, height: 1.9 }))] });
  addGablePeak(kit, frame, { base, peak });
  for (const x of [0, frame.width]) addBox(kit, frame, "buffTrim", { x, bottom: PORTAL.top, top: base + 0.9, width: 0.55, back: -0.4, front: 0.18 });
  for (const level of [PORTAL.top, 8.75]) addBox(kit, frame, "buffTrim", { x: middle, bottom: level, top: level + 0.2, width: frame.width, back: 0, front: 0.55 });
  for (let x = 0.3; x < frame.width; x += 0.35) addBox(kit, frame, "buffTrim", { x, bottom: PORTAL.top + 0.2, top: 8.75, width: 0.15, back: 0.3, front: 0.45 });
  const recessed = frameOf({ x: [ENTRANCE.x[0], ENTRANCE.x[1] - PORTAL.depth], z: ENTRANCE.z }, "east");
  addCurtain(kit, recessed, { left: middle - PORTAL.radius, right: middle + PORTAL.radius, bottom: ENTRANCE_FLOOR, top: PORTAL.springing + PORTAL.radius, columns: 4, rows: 2, frameMaterial: "bronze" });
  addGlassDoors(kit, recessed, { x: middle, floor: ENTRANCE_FLOOR });
}

function addLanding(kit: Kit): void {
  const { x: [back, front], z } = LANDING;
  const block = (east: number, top: number): void => {
    const frame = frameOf({ x: [back, east], z }, "east");
    addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: FOOT, top, width: frame.width, back: back - east, front: 0 });
  };
  for (let step = 0; step <= STEPS.count; step++) block(front + step * STEPS.tread, ENTRANCE_FLOOR - step * STEPS.rise);
}

function addWestSide(kit: Kit): void {
  const frame = frameOf(WEST_BAY, "west");
  addStoneWall(kit, frame, { bottom: FOOT, top: EAVES, openings: windowsAt([frame.width / 2 - 1.1, frame.width / 2 + 1.1], 1.05, [FIRST, SECOND]) });
  addDentilCornice(kit, frame, EAVES);
  for (const side of ["north", "west", "south"] as const) {
    const wall = frameOf(ANNEX, side);
    addStoneWall(kit, wall, { bottom: FOOT, top: ANNEX_TOP, openings: side === "west" ? windowsAt([2.2, 4.6, 8.2, 10.6], 1.05, [{ sill: 1.3, height: 1.5 }]) : [] });
    addBox(kit, wall, "buffTrim", { x: wall.width / 2, bottom: ANNEX_TOP - 0.25, top: ANNEX_TOP, width: wall.width + 0.2, back: -0.3, front: 0.1 });
  }
  const top = frameOf(ANNEX, "west");
  addBox(kit, top, "darkRoof", { x: top.width / 2, bottom: ANNEX_TOP - 0.3, top: ANNEX_TOP - 0.1, width: top.width, back: ANNEX.x[0] - ANNEX.x[1], front: 0 });
}
