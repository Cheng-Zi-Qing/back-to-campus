import type { BufferGeometry } from "three";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addFramedWall } from "../../../src/architecture/framedWall";
import type { FramedLook } from "../../../src/architecture/framedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addPlane } from "../../../src/architecture/curvedBands";
import { COURT, EAST, EAST_NORTH_END, EAST_SOUTH_END, LEVEL, LINK, MAYFLOWER_SITE, PENTHOUSE, STORE, TERRACE_WALLS, WEST, WEST_NORTH_END, WEST_SOUTH_END } from "./mayflowerPlan";

const LOOK: FramedLook = { wall: "umberBrick", frame: "sandPrecast", sash: "maroonSteel" };
const { foot, floor, base, storey, storeys, roof } = LEVEL;
const BAY = 10.13;
const FRONT_BAYS = 13;
const BEAM_FOOT = base - storey * 0.255;

export function buildMayflower(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addWalls(kit);
  addGroundFront(kit);
  addEntrance(kit);
  addCourt(kit);
  addRoofs(kit);
  addTerraceWalls(kit);
  return MAYFLOWER_SITE.place(kit.build());
}

type Face = Readonly<{ from: readonly [number, number]; to: readonly [number, number]; isBlank?: boolean }>;
const FACES: readonly Face[] = [
  { from: [0, 0], to: [0, -131.7] },
  { from: [16, -86], to: [16, 2.3] },
  { from: [16, -131.7], to: [16, -101.7] },
  { from: [16, -101.7], to: [35, -101.7] },
  { from: [35, -101.7], to: [35, -132.2] },
  { from: [51, -132.2], to: [51, -91.4] },
  { from: [46.8, -86], to: [16, -86] },
  { from: [6.2, 0], to: [0, 0], isBlank: true },
  { from: [6.2, 2.3], to: [6.2, 0], isBlank: true },
  { from: [16, 2.3], to: [6.2, 2.3], isBlank: true },
  { from: [0, -131.7], to: [6.7, -131.7], isBlank: true },
  { from: [6.7, -131.7], to: [6.7, -134.3], isBlank: true },
  { from: [6.7, -134.3], to: [13.1, -134.3], isBlank: true },
  { from: [13.1, -134.3], to: [13.1, -131.7], isBlank: true },
  { from: [13.1, -131.7], to: [16, -131.7], isBlank: true },
  { from: [35, -132.2], to: [41.3, -132.2], isBlank: true },
  { from: [41.3, -132.2], to: [41.3, -134.5], isBlank: true },
  { from: [41.3, -134.5], to: [47.1, -134.5], isBlank: true },
  { from: [47.1, -134.5], to: [47.1, -132.2], isBlank: true },
  { from: [47.1, -132.2], to: [51, -132.2], isBlank: true },
  { from: [51, -91.4], to: [46.8, -91.4], isBlank: true },
  { from: [46.8, -91.4], to: [46.8, -86], isBlank: true },
];

const faceFrame = ({ from, to }: Pick<Face, "from" | "to">): FacadeFrame => facadeFrame({ x: from[0], z: from[1] }, { x: to[0], z: to[1] });

function addWalls(kit: Kit): void {
  for (const { isBlank = false, ...ends } of FACES) {
    const frame = faceFrame(ends);
    addFramedWall(kit, frame, { foot, base, storey, storeys, bays: Math.max(1, Math.round(frame.width / BAY)), look: LOOK, isBlank });
    addBox(kit, frame, "darkRoof", { x: frame.width / 2, bottom: base + storeys * storey, top: roof + 0.12, width: frame.width + 0.9, back: -0.3, front: 0.45 });
  }
  addStairLights(kit, faceFrame({ from: [6.2, 2.3], to: [6.2, 0] }), { sillShare: 0.34, x: 1.15, width: 1.5 });
  for (const x of [6.7, 41.3]) addStairLights(kit, faceFrame({ from: [x, x < 40 ? -131.7 : -132.2], to: [x, x < 40 ? -134.3 : -134.5] }), { sillShare: 0, x: 1.6, width: 0.95 });
}

function addStairLights(kit: Kit, frame: FacadeFrame, { sillShare, x, width }: Readonly<{ sillShare: number; x: number; width: number }>): void {
  for (let level = 0; level < storeys; level++) {
    const [bottom, top] = [base + (level + sillShare) * storey, base + (level + 0.745) * storey];
    addBox(kit, frame, "darkRoof", { x, bottom, top, width, back: 0, front: 0.05 });
    for (const share of [-0.5, 0, 0.5]) addBox(kit, frame, "bronze", { x: x + share * width, bottom, top, width: 0.06, back: 0.05, front: 0.09 });
  }
}

const GLAZED_BAYS = [0, 1, 2, 4, 5, 6] as const;
const ENTRANCE_BAY = 3;
type Unit = Readonly<{ at: number; kind: "window" | "door" }>;
const windowAt = (at: number): Unit => ({ at, kind: "window" });
const doorAt = (at: number): Unit => ({ at, kind: "door" });
const UNIT_BAYS: Readonly<Record<number, readonly Unit[]>> = {
  7: [windowAt(0.15), windowAt(0.42), doorAt(0.68), windowAt(0.88)],
  8: [windowAt(0.12), doorAt(0.3), windowAt(0.58), windowAt(0.86)],
  9: [doorAt(0.08), windowAt(0.24), windowAt(0.42), doorAt(0.6), windowAt(0.8)],
  10: [windowAt(0.12), doorAt(0.33), windowAt(0.5), windowAt(0.75)],
  11: [windowAt(0.12), windowAt(0.38), doorAt(0.68), windowAt(0.86)],
  12: [windowAt(0.13), doorAt(0.29), windowAt(0.47), windowAt(0.83)],
};
const UNIT = { window: { width: 1.5, sill: 0.65, high: 1.15 }, door: { width: 0.95, high: 1.95 }, front: 0.05 } as const;

function addGroundFront(kit: Kit): void {
  const frame = frameOf(WEST, "west");
  const bay = frame.width / FRONT_BAYS;
  for (const index of GLAZED_BAYS) {
    const [left, right] = [index * bay + 0.25, (index + 1) * bay - 0.25];
    addBox(kit, frame, "paleMetal", { x: (left + right) / 2, bottom: BEAM_FOOT - 0.3, top: BEAM_FOOT, width: right - left, back: 0, front: 0.12 });
    addCurtain(kit, frame, { left, right, bottom: floor, top: BEAM_FOOT - 0.3, columns: 6, rows: 1, frameMaterial: "paleMetal" });
  }
  for (const [index, units] of Object.entries(UNIT_BAYS)) for (const { at, kind } of units) {
    const x = (Number(index) + at) * bay;
    if (kind === "window") addUnitWindow(kit, frame, x);
    else addUnitDoor(kit, frame, x);
  }
}

function addUnitWindow(kit: Kit, frame: FacadeFrame, x: number): void {
  const { width, sill, high } = UNIT.window;
  const [bottom, top] = [floor + sill, floor + sill + high];
  addBox(kit, frame, "sandPrecast", { x, bottom: top, top: BEAM_FOOT, width, back: 0, front: UNIT.front });
  addCurtain(kit, frame, { left: x - width / 2, right: x + width / 2, bottom, top, columns: 2, rows: 1, frameMaterial: "paleMetal" });
  addBox(kit, frame, "sandPrecast", { x, bottom: bottom - 0.12, top: bottom - 0.03, width: width + 0.1, back: 0, front: 0.2 });
}

function addUnitDoor(kit: Kit, frame: FacadeFrame, x: number): void {
  const { width, high } = UNIT.door;
  addBox(kit, frame, "sandPrecast", { x, bottom: floor + high, top: BEAM_FOOT, width, back: 0, front: UNIT.front });
  addBox(kit, frame, "paleMetal", { x, bottom: floor, top: floor + high, width, back: 0, front: 0.12 });
  for (const [bottom, top] of [[0.3, 0.9], [1.05, 1.75]] as const) addBox(kit, frame, "curtainGlass", { x, bottom: floor + bottom, top: floor + top, width: width - 0.4, back: 0.12, front: 0.14 });
}

function addEntrance(kit: Kit): void {
  const frame = frameOf(WEST, "west");
  const left = (ENTRANCE_BAY * frame.width) / FRONT_BAYS + 0.25;
  const right = ((ENTRANCE_BAY + 1) * frame.width) / FRONT_BAYS - 0.25;
  addCurtain(kit, frame, { left, right, bottom: floor, top: BEAM_FOOT, columns: 7, rows: 1, frameMaterial: "paleMetal" });
  for (const x of [left + 5, left + 7.1]) addGlassDoors(kit, frame, { x, floor, frameMaterial: "paleMetal" });
  addBox(kit, frame, "paleMetal", { x: left + 6, bottom: BEAM_FOOT - 0.05, top: BEAM_FOOT + 0.55, width: 8.4, back: 0, front: 1.9 });
}

const COURT_ROOF = -9.5;
const COURT_STEP = 20.5;

function addCourt(kit: Kit): void {
  const north = frameOf(COURT, "north");
  addPlainWall(kit, north, { bottom: foot, top: COURT_ROOF, material: "sandPrecast" });
  addCurtain(kit, north, { left: 0.6, right: north.width - 0.6, bottom: floor, top: COURT_ROOF - 0.7, columns: 12, rows: 1, frameMaterial: "steel" });
  addGlassDoors(kit, north, { x: 13, floor });
  addBox(kit, north, "sandPrecast", { x: north.width / 2, bottom: COURT_ROOF - 0.55, top: COURT_ROOF, width: north.width, back: 0, front: 1.4 });
  addPlane(kit, { outline: cornersOf({ ...COURT, x: [COURT_STEP, COURT.x[1]] }), height: COURT_ROOF, material: "roof", facing: "up" });
  addPlane(kit, { outline: cornersOf({ ...COURT, x: [COURT.x[0], COURT_STEP] }), height: COURT_ROOF - 0.6, material: "roof", facing: "up" });
  addPlainWall(kit, frameOf({ ...COURT, x: [COURT_STEP, COURT.x[1]] }, "west"), { bottom: COURT_ROOF - 0.6, top: COURT_ROOF, material: "sandPrecast" });
  addParapetBlock(kit, { plot: STORE, foot, top: -10.6, drop: 0.2, wall: "umberBrick", coping: "sandPrecast" });
}

function addRoofs(kit: Kit): void {
  for (const plot of [WEST, WEST_SOUTH_END, WEST_NORTH_END, LINK, EAST, EAST_SOUTH_END, EAST_NORTH_END]) addPlane(kit, { outline: cornersOf(plot), height: roof, material: "roof", facing: "up" });
  addParapetBlock(kit, { plot: PENTHOUSE, foot: roof, top: 15.7, drop: 0.15, wall: "lightMetal", coping: "lightMetal" });
  const cage: Plot = { x: [PENTHOUSE.x[0] - 0.6, PENTHOUSE.x[1] - 0.2], z: PENTHOUSE.z };
  for (const side of ["north", "south", "east", "west"] satisfies readonly Side[]) addCage(kit, frameOf(cage, side));
}

const CAGE = { top: 16.1, post: 0.12, every: 2.8 } as const;

function addCage(kit: Kit, frame: FacadeFrame): void {
  const spans = Math.max(1, Math.round(frame.width / CAGE.every));
  for (let index = 0; index <= spans; index++) addBox(kit, frame, "steel", { x: (index * frame.width) / spans, bottom: roof, top: CAGE.top, width: CAGE.post, back: -CAGE.post / 2, front: CAGE.post / 2 });
  for (const level of [11.3, 13.6, 14.8, CAGE.top - 0.06]) addBox(kit, frame, "steel", { x: frame.width / 2, bottom: level - 0.05, top: level + 0.05, width: frame.width, back: -0.05, front: 0.05 });
}

const KERB_TOP = -12.85;
const RAIL = { high: 0.95, every: 2.4 } as const;

function addTerraceWalls(kit: Kit): void {
  for (const plot of TERRACE_WALLS) {
    addParapetBlock(kit, { plot, foot, top: KERB_TOP, drop: 0.02, wall: "formedConcrete", coping: "formedConcrete" });
    const isAcross = plot.x[1] - plot.x[0] > plot.z[1] - plot.z[0];
    addRail(kit, frameOf(plot, isAcross ? "north" : "west"));
  }
}

function addRail(kit: Kit, frame: FacadeFrame): void {
  const spans = Math.round(frame.width / RAIL.every);
  for (let index = 0; index <= spans; index++) addBox(kit, frame, "steel", { x: (index * frame.width) / spans, bottom: KERB_TOP, top: KERB_TOP + RAIL.high, width: 0.07, back: -0.2, front: -0.13 });
  for (const share of [0.12, 0.32, 0.52, 0.72, 1]) addBox(kit, frame, "steel", { x: frame.width / 2, bottom: KERB_TOP + RAIL.high * share - 0.05, top: KERB_TOP + RAIL.high * share, width: frame.width, back: -0.19, front: -0.14 });
}
