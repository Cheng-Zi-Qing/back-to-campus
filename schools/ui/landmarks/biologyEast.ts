import { BoxGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addBand, addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addFramedWindow } from "../../../src/architecture/framedWindow";
import { addPanelSeams } from "../../../src/architecture/gabledShed";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, quadsGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const BIOLOGY_EAST_ID = 120257786;

const FOOT = -7;
const TERRACE = -2.65;
const NORTH_BLOCK: Plot = { x: [271.6, 323.5], z: [-42.9, -33.8] };
const STAIR_TOWER: Plot = { x: [267.5, 271.6], z: [-43.1, -33.8] };
const LABS: Plot = { x: [285.7, 323.9], z: [-33.8, -22.9] };
const CORNER: Plot = { x: [270.6, 285.7], z: [-33.8, -21.9] };
const PIER: Plot = { x: [267, 270.6], z: [-33.8, -29.8] };
const RED_WALL: Plot = { x: [278.5, 287], z: [-22.9, -18.7] };
const LECTURE_WALL: Plot = { x: [267.4, 271.1], z: [-62.6, -45.4] };
const LECTURE_ROOMS: readonly Plot[] = [{ x: [271.1, 284.1], z: [-66.2, -53.2] }, { x: [271.1, 294.2], z: [-53.2, -42.9] }];
const ROOF = { labs: 10.7, parapet: 11.6, north: 15, tower: 17.5 } as const;
const UPPER = [{ bottom: 2.45, top: 5.15 }, { bottom: 6.9, top: 9.75 }] as const;

export const biologyEastWalls: readonly Ring[] = [NORTH_BLOCK, STAIR_TOWER, LABS, CORNER, PIER, RED_WALL, LECTURE_WALL, ...LECTURE_ROOMS].map((plot) => cornersOf(plot).map(({ x, z }) => [x, z] as const));

export function buildBiologyEast(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addBrickBlocks(kit);
  addLabs(kit);
  addEastEnd(kit);
  addCornerBlock(kit);
  addEntrance(kit);
  addGreenhouse(kit);
  addLectureRooms(kit);
  return kit.build();
}

const NORTH_WINDOWS = { columns: [272.5, 275.2, 277.9, 280.6, 283.4], floors: [2.75, 6.65, 10.65], width: 1.35, height: 1.9 } as const;
const WIDE_WINDOWS = { columns: [302.5, 307.5, 312.5, 317.5], width: 3.4 } as const;
const SLOT = { bottom: -2.8, top: 13.6 } as const;

function addBrickBlocks(kit: Kit): void {
  addParapetBlock(kit, { plot: NORTH_BLOCK, foot: FOOT, top: ROOF.north, drop: 0.25, wall: "taupeBrick", coping: "metalPanel" });
  addParapetBlock(kit, { plot: STAIR_TOWER, foot: FOOT, top: ROOF.tower, drop: 0.4, wall: "taupeBrick", coping: "metalPanel" });
  const north = frameOf(NORTH_BLOCK, "north");
  const along = (x: number): number => NORTH_BLOCK.x[1] - x;
  for (const bottom of NORTH_WINDOWS.floors) {
    const openings = [...NORTH_WINDOWS.columns.map((x) => ({ x, width: NORTH_WINDOWS.width, panes: 1 })), ...WIDE_WINDOWS.columns.map((x) => ({ x, width: WIDE_WINDOWS.width, panes: 3 }))];
    for (const { x, width, panes } of openings) addFramedWindow(kit, north, { left: along(x) - width / 2, right: along(x) + width / 2, bottom, top: bottom + NORTH_WINDOWS.height, panes, surround: "metalPanel" });
  }
  addCurtain(kit, frameOf(STAIR_TOWER, "north"), { left: 1.3, right: 3.6, ...SLOT, columns: 2, rows: 11 });
  addCurtain(kit, frameOf(STAIR_TOWER, "west"), { left: 2, right: 3.1, ...SLOT, columns: 1, rows: 11 });
}

const BAYS = 6;
const GRID = { post: 0.75, front: 0.35 } as const;
const LAB_FLOORS = [
  { bottom: -3.1, top: 0.35, blind: "frostedGlass" },
  { bottom: 1.25, top: 5.15, blind: "spandrel" },
  { bottom: 5.75, top: 9.55, blind: "spandrel" },
] as const;

function addLabs(kit: Kit): void {
  addParapetBlock(kit, { plot: LABS, foot: FOOT, top: ROOF.labs + 0.45, drop: 0.45, wall: "formedConcrete", coping: "formedConcrete" });
  const south = frameOf(LABS, "south");
  const pitch = south.width / BAYS;
  for (const { bottom, top, blind } of LAB_FLOORS) {
    for (let bay = 0; bay < BAYS; bay++) {
      const [left, right] = [bay * pitch + GRID.post / 2, (bay + 1) * pitch - GRID.post / 2];
      const split = blind === "spandrel" ? top - 1.15 : bottom + 1.05;
      addCurtain(kit, south, { left, right, bottom: Math.min(bottom, split), top: split, columns: 2, rows: blind === "spandrel" ? 2 : 1, glass: blind === "spandrel" ? "curtainGlass" : blind });
      addCurtain(kit, south, { left, right, bottom: split, top, columns: 2, rows: blind === "spandrel" ? 1 : 2, glass: blind === "spandrel" ? blind : "curtainGlass" });
    }
  }
  for (let post = 0; post <= BAYS; post++) addBox(kit, south, "formedConcrete", { x: post * pitch, bottom: FOOT, top: ROOF.labs + 0.4, width: GRID.post, back: 0, front: GRID.front });
  for (const [bottom, top] of [[FOOT, -3.1], [0.35, 1.25], [5.15, 5.75], [9.55, ROOF.labs + 0.4]] as const) addBox(kit, south, "formedConcrete", { x: south.width / 2, bottom, top, width: south.width, back: 0, front: GRID.front - 0.04 });
  addBox(kit, south, "formedConcrete", { x: south.width / 2 + 0.7, bottom: FOOT, top: TERRACE, width: south.width - 1.4, back: 0, front: 2.6 });
}

function addWhitePanels(kit: Kit, frame: FacadeFrame, { bottom, top, front }: Readonly<{ bottom: number; top: number; front: number }>): void {
  addBox(kit, frame, "paleMetal", { x: frame.width / 2, bottom, top, width: frame.width, back: 0, front });
  const rows = Math.max(1, Math.round((top - bottom) / 0.85));
  for (let row = 1; row < rows; row++) addBox(kit, frame, "lightMetal", { x: frame.width / 2, bottom: bottom + ((top - bottom) * row) / rows - 0.015, top: bottom + ((top - bottom) * row) / rows + 0.015, width: frame.width, back: front, front: front + 0.01 });
  const columns = Math.round(frame.width / 1.5);
  for (let column = 1; column < columns; column++) addBox(kit, frame, "lightMetal", { x: (column * frame.width) / columns, bottom, top, width: 0.03, back: front, front: front + 0.01 });
}

function addEastEnd(kit: Kit): void {
  const east = frameOf(LABS, "east");
  const panels = facadeFrame({ x: LABS.x[1], z: -30.4 }, { x: LABS.x[1], z: LABS.z[1] });
  addWhitePanels(kit, panels, { bottom: 1.2, top: ROOF.labs + 0.45, front: 0.45 });
  for (const { bottom, top } of UPPER) {
    addBox(kit, panels, "curtainGlass", { x: 3.3, bottom, top, width: 5.3, back: 0.45, front: 0.47 });
    addFramedWindow(kit, panels, { left: 0.65, right: 5.95, bottom, top, panes: 4, surround: "lightMetal" });
    for (let pane = 0; pane <= 4; pane++) addBox(kit, panels, "steel", { x: 0.65 + pane * 1.325, bottom, top, width: 0.07, back: 0.47, front: 0.53 });
  }
  addPanelSeams(kit, panels, { bottom: -3.6, top: 1.2, spacing: 1.5 });
  addCurtain(kit, east, { left: 7.55, right: 8.85, bottom: -2.5, top: ROOF.labs, columns: 1, rows: 8 });
  addBox(kit, east, "taupeBrick", { x: (8.85 + east.width) / 2, bottom: FOOT, top: ROOF.labs + 0.45, width: east.width - 8.85, back: 0, front: 0.04 });
}

const BALCONY = { from: 8.2, deep: 1.6 } as const;
const WHITE_BANDS = [[1.25, UPPER[0].bottom], [UPPER[0].top, UPPER[1].bottom], [UPPER[1].top, ROOF.parapet]] as const;

function addCornerBlock(kit: Kit): void {
  addWall(kit, { path: cornersOf({ x: [CORNER.x[0] + 0.1, CORNER.x[1]], z: [CORNER.z[0], CORNER.z[1] - BALCONY.deep] }), closed: true, bottom: 1.25, top: ROOF.labs, material: "paleMetal" });
  addPlane(kit, { outline: cornersOf(CORNER), height: ROOF.labs, material: "roof", facing: "up" });
  addPlane(kit, { outline: cornersOf(CORNER), height: 1.25, material: "panel", facing: "down" });
  const south = frameOf(CORNER, "south");
  const west = facadeFrame({ x: CORNER.x[0], z: CORNER.z[1] }, { x: CORNER.x[0], z: PIER.z[1] });
  for (const [bottom, top] of WHITE_BANDS) for (const frame of [south, west]) addWhitePanels(kit, frame, { bottom, top, front: 0.12 });
  for (const { bottom, top } of UPPER) {
    addCurtain(kit, south, { left: 0, right: BALCONY.from, bottom, top, columns: 6, rows: 1 });
    addCurtain(kit, west, { left: 1.2, right: west.width, bottom, top, columns: 5, rows: 1 });
    for (const [frame, right] of [[south, BALCONY.from], [west, west.width]] as const) addBox(kit, frame, "lightMetal", { x: right / 2, bottom: top - 0.95, top: top - 0.85, width: right, back: 0.08, front: 0.32 });
    addBox(kit, south, "paleMetal", { x: BALCONY.from + 0.2, bottom, top, width: 0.4, back: -BALCONY.deep, front: 0.1 });
    addBox(kit, south, "panel", { x: (BALCONY.from + south.width) / 2, bottom: bottom - 0.05, top: bottom, width: south.width - BALCONY.from, back: -BALCONY.deep, front: 0 });
    addCurtain(kit, frameOf({ x: [CORNER.x[0] + BALCONY.from + 0.4, CORNER.x[1]], z: [CORNER.z[0], CORNER.z[1] - BALCONY.deep] }, "south"), { left: 0, right: south.width - BALCONY.from - 0.4, bottom, top: top - 0.9, columns: 4, rows: 1 });
    addCurtain(kit, frameOf({ x: [CORNER.x[0] + BALCONY.from + 0.4, CORNER.x[1]], z: [CORNER.z[0], CORNER.z[1] - BALCONY.deep] }, "south"), { left: 0, right: south.width - BALCONY.from - 0.4, bottom: top - 0.9, top, columns: 4, rows: 1, glass: "spandrel" });
  }
  addPier(kit);
}

function addPier(kit: Kit): void {
  addParapetBlock(kit, { plot: { x: PIER.x, z: PIER.z }, foot: 1.2, top: ROOF.parapet, drop: 0.5, wall: "paleMetal", coping: "paleMetal" });
  const west = frameOf(PIER, "west");
  for (const side of ["west", "south"] satisfies readonly Side[]) addWhitePanels(kit, frameOf(PIER, side), { bottom: 1.2, top: ROOF.parapet, front: 0.05 });
  addBox(kit, west, "paleMetal", { x: west.width - 0.8, bottom: FOOT, top: 1.2, width: 1.6, back: -1.4, front: 0.05 });
  addCurtain(kit, west, { left: 0.7, right: 2.5, bottom: 7.4, top: 9.8, columns: 2, rows: 2 });
  addCurtain(kit, frameOf({ x: [269.4, 270.6], z: PIER.z }, "west"), { left: 0, right: west.width, bottom: TERRACE, top: 1.2, columns: 3, rows: 1 });
}

const CANOPY: Plot = { x: [266.9, 282.4], z: [-29.8, -17.8] };
const SOFFIT = 0.65;
const RED = { top: 2, plinth: -2.6, bands: [-1.6, -0.3, 1] } as const;

function addRedStone(kit: Kit, plot: Plot, { top, plinth, bands, sides }: Readonly<{ top: number; plinth: number; bands: readonly number[]; sides: readonly Side[] }>): void {
  addParapetBlock(kit, { plot, foot: FOOT, top, drop: 0.2, wall: "redSandstone", coping: "redSandstone" });
  for (const side of sides) {
    const frame = frameOf(plot, side);
    addBox(kit, frame, "graniteSlab", { x: frame.width / 2, bottom: FOOT, top: plinth, width: frame.width + 0.1, back: 0, front: 0.06 });
    for (const level of bands) addBox(kit, frame, "terracotta", { x: frame.width / 2, bottom: level, top: level + 0.22, width: frame.width, back: 0, front: 0.012 });
  }
}

const STEP_RAILS = [5.7, 8.4, 11.1];
const RAIL = { high: 0.95, run: 1.5, back: 0.3, drop: 0.64, thick: 0.05 } as const;

function addStepRail(kit: Kit, front: FacadeFrame, x: number): void {
  const floor = TERRACE - 0.2;
  for (const [out, foot] of [[-RAIL.back, floor], [RAIL.run, floor - RAIL.drop]] as const) addBox(kit, front, "steel", { x, bottom: foot - 0.1, top: foot + RAIL.high, width: 0.06, back: out - 0.03, front: out + 0.03 });
  const reach = RAIL.run + RAIL.back;
  const slope = new Matrix4().makeRotationX(Math.atan2(RAIL.drop, reach));
  for (const share of [0.5, 1]) {
    const middle = new Matrix4().makeTranslation(x, floor - RAIL.drop / 2 + RAIL.high * share, (RAIL.run - RAIL.back) / 2);
    kit.add("steel", new BoxGeometry(RAIL.thick, RAIL.thick, Math.hypot(reach, RAIL.drop)), front.matrix.clone().multiply(middle).multiply(slope));
  }
}

function addEntrance(kit: Kit): void {
  addBand(kit, { outline: cornersOf(CANOPY), bottom: SOFFIT, top: 1.4, edge: "lightMetal", underside: "panel" });
  addRedStone(kit, RED_WALL, { ...RED, sides: ["south", "west", "east"] });
  const terrace: Plot = { x: [267, 278.5], z: [-29.8, -18.4] };
  addBand(kit, { outline: cornersOf(terrace), bottom: FOOT, top: TERRACE - 0.2, edge: "formedConcrete", underside: "formedConcrete" });
  const lobby: Plot = { x: [271.6, 278.5], z: [-29.8, -23.6] };
  const [south, west] = [frameOf(lobby, "south"), frameOf(lobby, "west")];
  addCurtain(kit, south, { left: 0, right: south.width, bottom: TERRACE - 0.2, top: SOFFIT, columns: 5, rows: 2, frameMaterial: "bronze" });
  addCurtain(kit, west, { left: 0, right: west.width, bottom: TERRACE - 0.2, top: SOFFIT, columns: 4, rows: 2, frameMaterial: "bronze" });
  for (const x of [2.4, 4.6]) addGlassDoors(kit, south, { x, floor: TERRACE - 0.2, frameMaterial: "bronze" });
  const front = frameOf(terrace, "south");
  for (const x of [0.6, 6.4]) addBox(kit, front, "formedConcrete", { x, bottom: FOOT, top: SOFFIT, width: 0.7, back: -5.2, front: -4.5 });
  addBox(kit, front, "formedConcrete", { x: 2.6, bottom: FOOT, top: TERRACE + 0.35, width: 5.2, back: -0.4, front: 0 });
  addBox(kit, frameOf(terrace, "west"), "formedConcrete", { x: 6.9, bottom: FOOT, top: TERRACE + 0.35, width: 9, back: -0.4, front: 0 });
  for (let step = 0; step < 4; step++) addBox(kit, front, "formedConcrete", { x: 8.4, bottom: FOOT, top: TERRACE - 0.36 - step * 0.16, width: 6, back: step * 0.33, front: (step + 1) * 0.33 });
  for (const x of STEP_RAILS) addStepRail(kit, front, x);
}

const GLASSHOUSE = { x: [272, 322.6], front: -25.7, back: -33.2, sill: 10.7, eave: 13.7, ridge: 17, bars: 34, rails: 5 } as const;

function addGreenhouse(kit: Kit): void {
  const { x: [west, east], front, back, sill, eave, ridge, bars, rails } = GLASSHOUSE;
  const south = frameOf({ x: [west, east], z: [back, front] }, "south");
  addCurtain(kit, south, { left: 0, right: south.width, bottom: sill, top: eave, columns: bars, rows: 2, glass: "clearGlass" });
  kit.add("clearGlass", quadsGeometry([[[west, eave, front], [east, eave, front], [east, ridge, back], [west, ridge, back]]]));
  for (const x of [west, east]) kit.add("clearGlass", quadsGeometry([[[x, sill, front], [x, eave, front], [x, ridge, back], [x, sill, back]]]));
  const slices = rails * 2;
  for (let rail = 0; rail <= rails; rail++) {
    const share = rail / rails;
    addBox(kit, south, "paleMetal", { x: south.width / 2, bottom: eave + share * (ridge - eave), top: eave + share * (ridge - eave) + 0.08, width: south.width, back: share * (back - front) - 0.06, front: share * (back - front) });
  }
  const steps = Array.from({ length: slices }, (_, index) => ({ low: index / slices, high: (index + 1) / slices }));
  for (let bar = 0; bar <= bars; bar++) {
    const x = west + ((east - west) * bar) / bars;
    for (const { low, high } of steps) {
      const at = (share: number, lift: number, aside: number) => [x + aside, eave + share * (ridge - eave) + lift, front + share * (back - front)] as const;
      kit.add("paleMetal", quadsGeometry([[at(low, 0.04, -0.035), at(low, 0.04, 0.035), at(high, 0.04, 0.035), at(high, 0.04, -0.035)]]));
    }
  }
}

function addLectureRooms(kit: Kit): void {
  addRedStone(kit, LECTURE_WALL, { top: 1.2, plinth: -2.5, bands: [-1.7, -0.6, 0.5], sides: ["west", "north", "south"] });
  const topOf = ({ z }: PlanPoint): number => 2 + Math.max(0, (-51.5 - z) / 14.7) * 1.6;
  for (const plot of LECTURE_ROOMS) {
    const outline = cornersOf(plot);
    addWall(kit, { path: outline, closed: true, bottom: FOOT, top: topOf, material: "paleMetal" });
    addPlane(kit, { outline, height: topOf, material: "roof", facing: "up" });
    for (const side of ["north", "east", "west"] satisfies readonly Side[]) {
      const frame = frameOf(plot, side);
      addPanelSeams(kit, frame, { bottom: -3.4, top: 1.95, spacing: 1.45 });
      for (const level of [-2.1, -0.8, 0.6]) addBox(kit, frame, "fin", { x: frame.width / 2, bottom: level, top: level + 0.03, width: frame.width, back: 0, front: 0.012 });
    }
  }
  addCurtain(kit, frameOf({ x: [270.3, 271.6], z: [-45.4, -43] }, "west"), { left: 0, right: 2.4, bottom: -3.3, top: 1.8, columns: 2, rows: 4 });
}
