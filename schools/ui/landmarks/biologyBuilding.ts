import type { BufferGeometry } from "three";
import { addBand } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addPanelSeams } from "../../../src/architecture/gabledShed";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addStepRail } from "../../../src/architecture/stepRail";
import type { Ring } from "../../../src/world/rings";
import { addOldHall, OLD_HALL } from "./biologyOldHall";

export const BIOLOGY_BUILDING_ID = 120257785;

const CONCRETE = "tanPrecast";
const FOOT = -6;
const TOP = 13.15;
const DROP = 0.4;
const FLOOR = -1.92;
const WING: Plot = { x: [218.95, 237.4], z: [-90.2, -18.2] };
const NORTH_PART: Plot = { x: WING.x, z: [-90.2, -59.24] };
const SOUTH_PART: Plot = { x: WING.x, z: [-49.3, -18.2] };
const CORE: Plot = { x: [220, 236.1], z: [-59.24, -49.3] };
const STAIR_FRONT: Plot = { x: [236.1, 237.9], z: [-57.4, -51.13] };
const LINK: Plot = { x: [226.4, 230.1], z: [-96.7, -90.2] };
const EAST_BEDS: readonly Plot[] = [{ x: [237.4, 239.1], z: [-90.2, -58.4] }, { x: [237.4, 239.1], z: [-50, -18.2] }];
const SOUTH_BEDS: readonly Plot[] = [{ x: [215.9, 226.2], z: [-18.2, -16.3] }, { x: [228.7, 239.1], z: [-18.2, -16.3] }];

export const biologyBuildingWalls: readonly Ring[] = [WING, STAIR_FRONT, LINK, OLD_HALL, ...EAST_BEDS, ...SOUTH_BEDS].map((plot) => cornersOf(plot).map(({ x, z }) => [x, z] as const));

export function buildBiologyBuilding(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const plot of [NORTH_PART, SOUTH_PART]) {
    addParapetBlock(kit, { plot, foot: FOOT, top: TOP, drop: DROP, wall: CONCRETE, coping: CONCRETE });
    for (const side of ["east", "west"] as const) addRibbedWall(kit, frameOf(plot, side));
  }
  addParapetBlock(kit, { plot: CORE, foot: FOOT, top: TOP - 0.4, drop: 0.2, wall: CONCRETE, coping: CONCRETE });
  addEastEntrance(kit);
  addSouthEnd(kit);
  addPanelSeams(kit, frameOf(NORTH_PART, "north"), { bottom: FOOT, top: TOP - 0.3, spacing: 2.1 });
  addRoofRooms(kit);
  addLink(kit);
  addBeds(kit);
  addOldHall(kit);
  return kit.build();
}

const BAYS = 20;
const BAY = 1.513;
const WINDOW = { width: 1.08, rows: [[2.65, 4.16], [6.15, 7.66], [9.68, 11.17]], ground: [-0.98, 0.37] } as const;
const LEDGE = 0.42;
const RIB = { width: 0.2, front: 0.6, bottom: 0.85, ground: 0.24 } as const;
type Span = readonly [bottom: number, top: number];

const floorProfile = ([sill, head]: Span): readonly Readonly<{ out: number; y: number }>[] => [
  { out: LEDGE, y: sill - 1.05 }, { out: LEDGE, y: sill - 0.82 }, { out: 0.02, y: sill - 0.04 }, { out: 0.02, y: head + 0.03 }, { out: 0.3, y: head + 0.48 }, { out: 0.3, y: head + 1.02 },
];
const PANEL_PROFILE = [{ out: 0, y: 0.8 }, { out: 0.1, y: 0.8 }, ...WINDOW.rows.flatMap(floorProfile), { out: LEDGE, y: 12.2 }, { out: LEDGE, y: TOP }, { out: 0, y: TOP }];

function addRibbedWall(kit: Kit, frame: FacadeFrame): void {
  const start = (frame.width - BAYS * BAY) / 2;
  kit.add(CONCRETE, sweepGeometry({ path: [{ x: frame.width, z: 0 }, { x: 0, z: 0 }], closed: false, profile: PANEL_PROFILE }), frame.matrix);
  for (let edge = 0; edge <= BAYS; edge++) {
    const x = start + edge * BAY;
    addBox(kit, frame, CONCRETE, { x, bottom: RIB.bottom + 0.35, top: TOP + 0.05, width: RIB.width, back: 0, front: RIB.front });
    addBox(kit, frame, CONCRETE, { x, bottom: RIB.bottom - 0.05, top: RIB.bottom + 0.35, width: RIB.width, back: 0, front: RIB.front / 2 });
    addBox(kit, frame, CONCRETE, { x, bottom: FOOT, top: RIB.bottom, width: RIB.width + 0.1, back: 0, front: RIB.ground });
  }
  for (let index = 0; index < BAYS; index++) for (const row of [WINDOW.ground, ...WINDOW.rows]) addPaleWindow(kit, frame, { x: start + (index + 0.5) * BAY, row, width: WINDOW.width });
}

function addPaleWindow(kit: Kit, frame: FacadeFrame, { x, row: [bottom, top], width }: Readonly<{ x: number; row: Span; width: number }>): void {
  const bar = { back: 0.02, front: 0.09 };
  addBox(kit, frame, "curtainGlass", { x, bottom, top, width, back: 0, front: 0.05 });
  for (const side of [-1, 1]) addBox(kit, frame, "paleMetal", { x: x + (side * (width - 0.07)) / 2, bottom, top, width: 0.07, ...bar });
  for (const [share, high] of [[0, 0.07], [0.2, 0.05], [0.78, 0.05], [1, 0.07]] as const) {
    const level = bottom + share * (top - bottom - high);
    addBox(kit, frame, "paleMetal", { x, bottom: level, top: level + high, width, ...bar });
  }
}

const STAIR = { bottom: 0.75, top: 12.7, seams: 1.25 } as const;
const DOORWAY = { x: 3.5, width: 2.1, top: 0.3 } as const;
const STEPS = { count: 5, rise: 0.19, tread: 0.34, start: 0.6 } as const;

function addEastEntrance(kit: Kit): void {
  const front = frameOf(STAIR_FRONT, "east");
  addParapetBlock(kit, { plot: STAIR_FRONT, foot: FOOT, top: STAIR.top, drop: 0.2, wall: CONCRETE, coping: CONCRETE });
  addBox(kit, front, CONCRETE, { x: front.width / 2, bottom: STAIR.bottom, top: STAIR.top, width: front.width, back: 0, front: 0.45 });
  for (let seam = 1; seam < 5; seam++) addBox(kit, front, "fin", { x: seam * STAIR.seams, bottom: STAIR.bottom, top: STAIR.top, width: 0.03, back: 0.45, front: 0.456 });
  for (const level of [4.4, 8.6]) addBox(kit, front, "fin", { x: front.width / 2, bottom: level, top: level + 0.03, width: front.width, back: 0.45, front: 0.456 });
  addCurtain(kit, front, { left: DOORWAY.x - DOORWAY.width / 2, right: DOORWAY.x + DOORWAY.width / 2, bottom: FLOOR, top: DOORWAY.top, columns: 3, rows: 1, frameMaterial: "paleMetal" });
  addGlassDoors(kit, front, { x: DOORWAY.x - 0.2, floor: FLOOR, frameMaterial: "paleMetal" });
  for (const z of [[-59.24, -57.4], [-51.13, -49.3]] as const) {
    const notch = frameOf({ x: [235, 236.1], z }, "east");
    addCurtain(kit, notch, { left: 0.1, right: notch.width - 0.1, bottom: FLOOR, top: 0.8, columns: 1, rows: 1, frameMaterial: "paleMetal" });
  }
  const landing = facadeFrame({ x: STAIR_FRONT.x[1], z: -58.2 }, { x: STAIR_FRONT.x[1], z: -50.2 });
  addBox(kit, landing, "formedConcrete", { x: landing.width / 2, bottom: FOOT, top: FLOOR, width: landing.width, back: -1.8, front: STEPS.start });
  for (let step = 0; step < STEPS.count; step++) addBox(kit, landing, "formedConcrete", { x: landing.width / 2, bottom: FOOT, top: FLOOR - (step + 1) * STEPS.rise, width: landing.width, back: STEPS.start, front: STEPS.start + (step + 1) * STEPS.tread });
  addStepRail(kit, landing, { x: 3.9, floor: FLOOR, run: [STEPS.start - 0.2, STEPS.start + STEPS.count * STEPS.tread], drop: STEPS.count * STEPS.rise, high: 0.95, material: "steel" });
}

const SOUTH = { windows: [8.43, 9.95], ribs: [7.7, 9.19, 10.68], ground: [1.2, 12.1, 16.6], door: 9.05, floor: -1.6 } as const;

function addSouthEnd(kit: Kit): void {
  const south = frameOf(SOUTH_PART, "south");
  addPanelSeams(kit, south, { bottom: 0.7, top: TOP - 0.3, spacing: 2.1 });
  for (const level of [4.55, 8.84]) addBox(kit, south, "fin", { x: south.width / 2, bottom: level, top: level + 0.03, width: south.width, back: 0, front: 0.012 });
  const [left, right] = [SOUTH.ribs[0], SOUTH.ribs[2]];
  addBox(kit, south, CONCRETE, { x: (left + right) / 2, bottom: 0.7, top: TOP, width: right - left, back: 0, front: 0.03 });
  for (const x of SOUTH.ribs) addBox(kit, south, CONCRETE, { x, bottom: 0.7, top: TOP + 0.05, width: 0.2, back: 0, front: 0.35 });
  const strip = facadeFrame({ x: WING.x[1], z: SOUTH_PART.z[1] + 0.03 }, { x: WING.x[0], z: SOUTH_PART.z[1] + 0.03 });
  for (const x of SOUTH.windows) for (const row of WINDOW.rows) {
    addPaleWindow(kit, strip, { x, row, width: WINDOW.width });
    addBox(kit, south, CONCRETE, { x, bottom: row[1] + 0.35, top: row[1] + 0.95, width: 1.3, back: 0, front: 0.22 });
  }
  addBox(kit, south, CONCRETE, { x: south.width / 2, bottom: 0.72, top: 0.95, width: south.width, back: 0, front: 0.12 });
  for (const x of SOUTH.ground) addPaleWindow(kit, south, { x, row: WINDOW.ground, width: WINDOW.width });
  addCurtain(kit, south, { left: 8.05, right: 10.05, bottom: SOUTH.floor, top: 0.62, columns: 2, rows: 1 });
  addGlassDoors(kit, south, { x: SOUTH.door, floor: SOUTH.floor });
  addBox(kit, south, "formedConcrete", { x: SOUTH.door, bottom: FOOT, top: SOUTH.floor, width: 2.5, back: 0, front: 1.4 });
  for (let step = 0; step < 6; step++) addBox(kit, south, "formedConcrete", { x: SOUTH.door, bottom: FOOT, top: SOUTH.floor - (step + 1) * STEPS.rise, width: 2.5, back: 1.4, front: 1.4 + (step + 1) * 0.32 });
}

const ROOF_ROOMS: readonly Readonly<{ plot: Plot; top: number }>[] = [
  { plot: { x: [225.8, 233.9], z: [-87, -61.5] }, top: 16.4 },
  { plot: { x: [228, 231.4], z: [-61.5, -48.5] }, top: 16.1 },
  { plot: { x: [225.8, 233.9], z: [-48.5, -21.5] }, top: 16.4 },
  { plot: { x: [221.2, 225.8], z: [-82, -63] }, top: 14.4 },
  { plot: { x: [221.2, 225.8], z: [-48.5, -27] }, top: 14.35 },
];

function addRoofRooms(kit: Kit): void {
  for (const { plot, top } of ROOF_ROOMS) addParapetBlock(kit, { plot, foot: TOP - DROP, top, drop: 0.08, wall: "lightMetal", coping: "lightMetal" });
}

const LINK_LEVEL = { floor: -2.9, bottom: 1.4, top: 9.4 } as const;
const CANOPY: Plot = { x: [224.1, 232.7], z: [-96.4, -90.4] };

function addLink(kit: Kit): void {
  addBand(kit, { outline: cornersOf(LINK), bottom: LINK_LEVEL.bottom, top: LINK_LEVEL.top, edge: "bronze", underside: CONCRETE });
  for (const side of ["east", "west"] satisfies readonly Side[]) {
    const frame = frameOf(LINK, side);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: LINK_LEVEL.bottom, top: LINK_LEVEL.top, columns: 4, rows: 6 });
  }
  addParapetBlock(kit, { plot: CANOPY, foot: LINK_LEVEL.bottom - 0.35, top: LINK_LEVEL.bottom, drop: 0.05, wall: CONCRETE, coping: CONCRETE });
  for (const side of ["east", "west"] satisfies readonly Side[]) {
    const frame = frameOf(LINK, side);
    addBox(kit, frame, "interior", { x: frame.width / 2, bottom: FOOT, top: LINK_LEVEL.bottom, width: frame.width, back: -0.2, front: -0.05 });
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: LINK_LEVEL.floor, top: LINK_LEVEL.bottom - 0.35, columns: 5, rows: 2 });
  }
  addGlassDoors(kit, frameOf(LINK, "west"), { x: 4.4, floor: LINK_LEVEL.floor });
}

function addBeds(kit: Kit): void {
  const walled = [...EAST_BEDS.map((plot) => ({ plot, top: -1.85 })), ...SOUTH_BEDS.map((plot) => ({ plot, top: -1.85 }))];
  for (const { plot, top } of walled) {
    addParapetBlock(kit, { plot, foot: FOOT, top, drop: 0.12, wall: "formedConcrete", coping: "formedConcrete" });
    addPanelSeams(kit, frameOf(plot, "east"), { bottom: FOOT, top: top - 0.15, spacing: 1.6 });
  }
}

const shrubRow = (x: number, spots: readonly number[], height: number) => spots.map((z) => ({ x, z, height, crownRadius: Math.min(0.62, height * 0.36) }));
export const biologyBuildingPlants = [...shrubRow(238.45, [-60.2, -61.9, -63.6, -48.9, -47.2, -45.4], 2.8), ...shrubRow(238.45, [-74.5, -84.5, -89, -37.5], 1.9)].map((shrub) => ({ ...shrub, species: "shrub" as const }));
