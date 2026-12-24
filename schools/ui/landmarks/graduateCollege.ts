import type { BufferGeometry } from "three";
import { addArcade } from "../../../src/architecture/arcade";
import type { ArchFill } from "../../../src/architecture/arcade";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addGlassDoors, addPanedWindow, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side, WallLook } from "../../../src/architecture/facade";
import { addRakedWall } from "../../../src/architecture/foldedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { placedIn, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening } from "../../../src/architecture/parts";
import { addPiercedScreen } from "../../../src/architecture/piercedScreen";
import { addHalfRoundWindow, addRidgeRoof } from "../../../src/architecture/romanesque";
import type { Arch } from "../../../src/architecture/romanesque";
import type { Sign } from "../../../src/architecture/lettering";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

export const GRADUATE_COLLEGE_ID = 99618933;
const BRICK = "brownBrick";
const STONE = "smoothStone";
const FOOT = -16.5;
export const RIVER_DOOR = { z: -325.75, floor: -13.12 } as const;
const WEST_GRADE = -14.7;

const RIVER_BLOCK: Plot = { x: [-363.1, -352.75], z: [-348.6, -302.9] };
const VESTIBULE: Plot = { x: [-361.5, -352.9], z: [-331.1, -320.4] };
const HALL_STEP: Plot = { x: [-363.1, -359.5], z: [-337.6, -314.2] };
const HALL: Plot = { x: [-378.6, -363.1], z: [-337.7, -313.8] };
const LEAN_TO: Plot = { x: [-375, -363.1], z: [-313.8, -311.5] };
const WEST_BLOCK: Plot = { x: [-384.1, -378.6], z: [-336.3, -315.3] };
const NORTH_WING: Plot = { x: [-387.8, -378.6], z: [-358.5, -336.3] };
const SOUTH_WING: Plot = { x: [-388.1, -379.1], z: [-315.3, -287.9] };
const NORTH_WALK: Plot = { x: [-378.5, -375.8], z: [-374.7, -337.7] };
const SOUTH_WALK: Plot = { x: [-379.1, -375], z: [-313.8, -276.2] };
const NORTH_STUDIO: Plot = { x: [-390.6, -375.7], z: [-386.15, -374.7] };
const SOUTH_STUDIO: Plot = { x: [-391.1, -375], z: [-276.2, -264.6] };

const TOP = { river: -3.8, vestibule: -2.25, hall: 1.4, wing: -7.4, walk: -9.1, studioEaves: -9.2, studioPeak: -7 } as const;
const PORTAL = { half: 4.9, front: 0.45, cornice: -3.45, opening: 1.5, head: -6.1, panelTop: -3.75, recess: 0.7, strip: 0.52, doorTop: -10.85, transomTop: -9.25 } as const;
const RIVER_WINDOW = { offsets: [6.76, 10.3, 13.8, 17.26, 20.8], width: 1.4, sill: -12.3, height: 3.2 } as const;
const WINDOW_LOOK: WallLook = { stone: STONE, frame: "sash", bay: 3.5, windowWidth: 1.4, rows: [], panes: [2, 3] };
const TALL_ARCH = { offsets: [-4.7, 0, 4.7], floor: -13.2, springing: -7.55, radius: 1.25 } as const;
const BLIND_ARCH = { floor: -13.5, springing: -10.75, radius: 0.85 } as const;
const WALK_ARCH = { spacing: 2.3, sill: -13.2, springing: -11.15, radius: 0.55, doorRadius: 0.78, doorSpringing: -11.4 } as const;
const STUDIO_DOOR = { half: 0.95, top: -11.6 } as const;
const STOOP = { half: 6.6, front: -385.6, steps: 9, tread: 0.32 } as const;

const ringOfPlot = (plot: Plot): Ring => cornersOf(plot).map(({ x, z }) => [x, z] as const);
export const graduateCollegeWalls: readonly Ring[] = [RIVER_BLOCK, HALL, LEAN_TO, WEST_BLOCK, NORTH_WING, SOUTH_WING, NORTH_WALK, SOUTH_WALK, NORTH_STUDIO, SOUTH_STUDIO].map(ringOfPlot);

const STOOP_FOOT = STOOP.front - STOOP.steps * STOOP.tread;
export const graduateCollegeDecks: readonly Deck[] = [
  { points: [{ x: STOOP_FOOT, y: WEST_GRADE, z: RIVER_DOOR.z }, { x: STOOP.front, y: TALL_ARCH.floor, z: RIVER_DOOR.z }, { x: WEST_BLOCK.x[0], y: TALL_ARCH.floor, z: RIVER_DOOR.z }], width: 2 * STOOP.half, kind: "path" },
];

const RIVER_FRONT = frameOf(RIVER_BLOCK, "east");
const RIVER_MIDDLE = RIVER_BLOCK.z[1] - RIVER_DOOR.z;
const MOTTO_FONT = "600 150px Optima, 'Gill Sans', sans-serif";
export const GRADUATE_COLLEGE_MOTTO: Sign = {
  width: 2.7, height: 2.1, color: "#7d7566",
  lines: [{ text: "ARS·LONGA", font: MOTTO_FONT, baseline: 210 }, { text: "VITA", font: MOTTO_FONT, baseline: 440 }, { text: "BREVIS·EST", font: MOTTO_FONT, baseline: 670 }],
  matrix: placedIn(RIVER_FRONT, RIVER_MIDDLE, (PORTAL.panelTop + PORTAL.head) / 2 - 0.05, PORTAL.front - 0.13),
};

export function buildGraduateCollege(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addRiverBlock(kit);
  addPortal(kit);
  addHall(kit);
  addParapetBlock(kit, { plot: LEAN_TO, foot: FOOT, top: -9.7, drop: 0.3, wall: BRICK, coping: STONE });
  addWestFront(kit);
  addWing(kit, { plot: NORTH_WING, arches: 3 });
  addWing(kit, { plot: SOUTH_WING, arches: 4 });
  addWalk(kit, { plot: NORTH_WALK, open: [-374.7, -358.5] });
  addWalk(kit, { plot: SOUTH_WALK, open: [-287.9, -276.2] });
  addStudio(kit, NORTH_STUDIO);
  addStudio(kit, SOUTH_STUDIO);
  return kit.build();
}

type Band = Readonly<{ bottom: number; top: number; out: number; gap?: readonly [left: number, right: number] }>;
function addBand(kit: Kit, frame: FacadeFrame, { bottom, top, out, gap }: Band): void {
  const ends = [-out, frame.width + out] as const;
  const runs = gap === undefined ? [ends] : [[ends[0], gap[0]] as const, [gap[1], ends[1]] as const];
  for (const [left, right] of runs) addBox(kit, frame, STONE, { x: (left + right) / 2, bottom, top, width: right - left, back: 0, front: out });
}

function addWindowWall(kit: Kit, frame: FacadeFrame, { spots, doorway }: Readonly<{ spots: readonly number[]; doorway: readonly Opening[] }>): void {
  const openings = spots.map((x): Opening => ({ x, bottom: RIVER_WINDOW.sill, width: RIVER_WINDOW.width, height: RIVER_WINDOW.height }));
  kit.add(BRICK, wallGeometry({ width: frame.width, bottom: FOOT, top: TOP.river, openings: [...openings, ...doorway], reveal: 0.3 }), frame.matrix);
  openings.forEach((opening, index) => addPanedWindow(kit, frame, { opening, look: WINDOW_LOOK, hasBlind: index % 3 === 1 }));
}

function addRiverBlock(kit: Kit): void {
  addParapetBlock(kit, { plot: RIVER_BLOCK, foot: FOOT, top: TOP.river, drop: 1.8, wall: BRICK, coping: STONE, ownWalls: ["north", "east", "south"] });
  addWindowWall(kit, RIVER_FRONT, {
    spots: [-1, 1].flatMap((side) => RIVER_WINDOW.offsets.map((offset) => RIVER_MIDDLE + side * offset)),
    doorway: [{ x: RIVER_MIDDLE, bottom: RIVER_DOOR.floor, width: 2 * PORTAL.opening, height: PORTAL.head - RIVER_DOOR.floor }],
  });
  for (const side of ["north", "south"] as const) addWindowWall(kit, frameOf(RIVER_BLOCK, side), { spots: [2.9, 7.4], doorway: [] });
  for (const side of ["north", "east", "south"] as const) {
    const frame = frameOf(RIVER_BLOCK, side);
    const gap = side === "east" ? ([RIVER_MIDDLE - PORTAL.half, RIVER_MIDDLE + PORTAL.half] as const) : undefined;
    addBand(kit, frame, { bottom: -5.15, top: -4.93, out: 0.14, gap });
    addBand(kit, frame, { bottom: -7.5, top: -7.38, out: 0.05, gap });
    addBand(kit, frame, { bottom: -12.62, top: -12.42, out: 0.08, gap });
  }
  for (const side of [-1, 1]) addBrickPanel(kit, RIVER_FRONT, { x: RIVER_MIDDLE + side * 13.7, half: 8, bottom: -7, top: -5.65 });
}

function addBrickPanel(kit: Kit, frame: FacadeFrame, { x, half, bottom, top }: Readonly<{ x: number; half: number; bottom: number; top: number }>): void {
  for (const level of [bottom, top]) addBox(kit, frame, BRICK, { x, bottom: level - 0.08, top: level + 0.08, width: 2 * half, back: 0, front: 0.05 });
  for (const end of [-1, 1]) addBox(kit, frame, BRICK, { x: x + end * half, bottom, top, width: 0.16, back: 0, front: 0.05 });
}

function addPortal(kit: Kit): void {
  const { half, front, cornice, opening, head, panelTop, recess, strip, doorTop, transomTop } = PORTAL;
  addParapetBlock(kit, { plot: VESTIBULE, foot: TOP.river - 1.8, top: TOP.vestibule, drop: 0.5, wall: BRICK, coping: STONE });
  const add = (material: FacadeMaterial, box: Readonly<{ x: number; width: number; bottom: number; top: number; back: number; front: number }>): void => addBox(kit, RIVER_FRONT, material, { ...box, x: RIVER_MIDDLE + box.x });
  for (const side of [-1, 1]) {
    add(STONE, { x: (side * (half + opening)) / 2, width: half - opening, bottom: FOOT, top: cornice, back: -recess, front });
    add(STONE, { x: (side * (half + opening)) / 2, width: 1.25, bottom: -7.9, top: -6.15, back: front, front: front + 0.05 });
  }
  add(STONE, { x: 0, width: 2 * opening, bottom: head, top: cornice, back: -recess, front: front - 0.14 });
  add(STONE, { x: 0, width: 2 * half + 0.6, bottom: cornice, top: cornice + 0.24, back: -0.2, front: front + 0.3 });
  add(STONE, { x: 0, width: 2 * half, bottom: cornice + 0.24, top: TOP.vestibule, back: -0.2, front: front - 0.05 });
  add("concrete", { x: 0, width: 2 * half, bottom: FOOT, top: RIVER_DOOR.floor, back: -recess, front: front + 0.9 });
  add("glass", { x: 0, width: 2 * opening, bottom: RIVER_DOOR.floor, top: head, back: -recess - 0.05, front: -recess });
  const inner = opening - strip;
  const screen = (left: number, right: number, bottom: number, top: number): void => addPiercedScreen(kit, RIVER_FRONT, { left: RIVER_MIDDLE + left, right: RIVER_MIDDLE + right, bottom, top, cell: strip, material: "terracotta", back: -recess + 0.05, front: -recess + 0.2 });
  screen(-opening, -inner, RIVER_DOOR.floor, head);
  screen(inner, opening, RIVER_DOOR.floor, head);
  screen(-inner, inner, transomTop, head);
  for (const level of [doorTop, transomTop]) add("bronze", { x: 0, width: 2 * inner, bottom: level - 0.09, top: level + 0.09, back: -recess, front: -recess + 0.16 });
  for (const x of [-inner + 0.25, 0, inner - 0.25]) add("bronze", { x, width: 0.05, bottom: doorTop, top: transomTop, back: -recess, front: -recess + 0.08 });
  addGlassDoors(kit, { ...RIVER_FRONT, matrix: placedIn(RIVER_FRONT, 0, 0, -recess - 0.1) }, { x: RIVER_MIDDLE, floor: RIVER_DOOR.floor, frameMaterial: "bronze", glass: "glass" });
}

const ALL_SIDES: readonly Side[] = ["north", "east", "south", "west"];

function addHall(kit: Kit): void {
  addParapetBlock(kit, { plot: HALL_STEP, foot: TOP.river - 1.8, top: -2.2, drop: 0.5, wall: BRICK, coping: STONE });
  addParapetBlock(kit, { plot: HALL, foot: FOOT, top: TOP.hall, drop: 1.2, wall: BRICK, coping: STONE });
  for (const side of ALL_SIDES) {
    addBand(kit, frameOf(HALL, side), { bottom: -0.15, top: 0.12, out: 0.42 });
    addBand(kit, frameOf(HALL, side), { bottom: -1.75, top: -1.6, out: 0.08 });
  }
}

function addWestFront(kit: Kit): void {
  const frame = frameOf(WEST_BLOCK, "west");
  addParapetBlock(kit, { plot: WEST_BLOCK, foot: FOOT, top: TOP.river, drop: 1.9, wall: BRICK, coping: STONE, ownWalls: ["west"] });
  const arches = TALL_ARCH.offsets.map((offset): Arch => ({ x: frame.width / 2 + offset, floor: TALL_ARCH.floor, springing: TALL_ARCH.springing, radius: TALL_ARCH.radius }));
  addArcade(kit, frame, { material: BRICK, bottom: FOOT, top: TOP.river, depth: 0.4, arches, fill: "glazed" });
  addBand(kit, frame, { bottom: -5.15, top: -4.93, out: 0.14 });
  for (const { x } of arches) addBox(kit, frame, "bronze", { x, bottom: TALL_ARCH.floor + 2.4, top: TALL_ARCH.floor + 2.62, width: 2 * TALL_ARCH.radius, back: -0.28, front: -0.1 });
  const platform = WEST_BLOCK.x[0] - STOOP.front;
  const stair = frame.width / 2;
  addBox(kit, frame, "concrete", { x: stair, bottom: FOOT, top: TALL_ARCH.floor, width: 2 * STOOP.half, back: 0, front: platform });
  const rise = (TALL_ARCH.floor - WEST_GRADE) / STOOP.steps;
  for (let step = 1; step < STOOP.steps; step++) addBox(kit, frame, "concrete", { x: stair, bottom: FOOT, top: TALL_ARCH.floor - step * rise, width: 2 * STOOP.half, back: platform, front: platform + step * STOOP.tread });
  for (const side of [-1, 1]) addBox(kit, frame, STONE, { x: stair + side * (STOOP.half + 0.25), bottom: FOOT, top: TALL_ARCH.floor + 0.12, width: 0.5, back: 0, front: platform + 1.2 });
}

function addWing(kit: Kit, { plot, arches: count }: Readonly<{ plot: Plot; arches: number }>): void {
  const frame = frameOf(plot, "west");
  addParapetBlock(kit, { plot, foot: FOOT, top: TOP.wing, drop: 1.7, wall: BRICK, coping: STONE, ownWalls: ["west"] });
  const bay = frame.width / count;
  const arches = Array.from({ length: count }, (_, index): Arch => ({ ...BLIND_ARCH, x: (index + 0.5) * bay }));
  addArcade(kit, frame, { material: BRICK, bottom: FOOT, top: TOP.wing, depth: 0.3, arches, fill: "blind" });
  for (let pipe = 1; pipe < count; pipe++) addBox(kit, frame, "metalPanel", { x: pipe * bay, bottom: WEST_GRADE, top: TOP.wing - 0.4, width: 0.12, back: 0, front: 0.14 });
}

type Walk = Readonly<{ plot: Plot; open: readonly [north: number, south: number] }>;

function addWalk(kit: Kit, { plot, open: [openNorth, openSouth] }: Walk): void {
  const open: Plot = { x: plot.x, z: [openNorth, openSouth] };
  const closed: Plot = { x: plot.x, z: openSouth === plot.z[1] ? [plot.z[0], openNorth] : [openSouth, plot.z[1]] };
  addWalkSide(kit, frameOf(open, "east"), "open");
  addWalkSide(kit, frameOf(open, "west"), "open");
  addWalkSide(kit, frameOf(closed, "east"), "glazed");
  for (const side of ["north", "south"] as const) addPlainWall(kit, frameOf(closed, side), { bottom: FOOT, top: TOP.walk, material: BRICK });
  addPlane(kit, { outline: cornersOf(open), height: TOP.walk - 1.3, material: "precast", facing: "down" });
  addPlane(kit, { outline: cornersOf(open), height: WEST_GRADE + 0.15, material: "concrete", facing: "up" });
  addPlane(kit, { outline: cornersOf(plot), height: TOP.walk - 0.7, material: "roof", facing: "up" });
}

function addWalkSide(kit: Kit, frame: FacadeFrame, fill: ArchFill): void {
  const count = Math.max(1, Math.floor(frame.width / WALK_ARCH.spacing));
  const doorAt = fill === "open" ? Math.floor(count / 2) : null;
  const arches = Array.from({ length: count }, (_, index): Arch => {
    const x = frame.width / 2 + (index - (count - 1) / 2) * WALK_ARCH.spacing;
    return index === doorAt ? { x, floor: WEST_GRADE + 0.15, springing: WALK_ARCH.doorSpringing, radius: WALK_ARCH.doorRadius } : { x, floor: WALK_ARCH.sill, springing: WALK_ARCH.springing, radius: WALK_ARCH.radius };
  });
  addArcade(kit, frame, { material: BRICK, bottom: FOOT, top: TOP.walk, depth: 0.4, arches, fill });
  addBox(kit, frame, STONE, { x: frame.width / 2, bottom: TOP.walk - 0.18, top: TOP.walk, width: frame.width, back: -0.47, front: 0.07 });
  addBox(kit, frame, STONE, { x: frame.width / 2, bottom: -10.28, top: -10.1, width: frame.width, back: 0, front: 0.07 });
  const door = doorAt === null ? undefined : arches[doorAt];
  if (door !== undefined) addBox(kit, frame, STONE, { x: door.x, bottom: door.springing + door.radius - 0.08, top: door.springing + door.radius + 0.5, width: 0.4, back: -0.1, front: 0.12 });
}

function addStudio(kit: Kit, plot: Plot): void {
  const { x: [west, east], z: [north, south] } = plot;
  const middle = (north + south) / 2;
  for (const side of ["north", "south"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top: TOP.studioEaves, material: BRICK });
  const [northWest, northEast, southEast, southWest] = cornersOf(plot);
  if (northWest === undefined || northEast === undefined || southEast === undefined || southWest === undefined) return;
  for (const [from, to] of [[northEast, southEast], [southWest, northWest]] as const) addRakedWall(kit, { from, to, foot: FOOT, tops: [[0, TOP.studioEaves + 0.35], [0.5, TOP.studioPeak + 0.35], [1, TOP.studioEaves + 0.35]], material: BRICK });
  addRidgeRoof(kit, { corners: [southWest, northWest, northEast, southEast], ridge: [{ x: west, z: middle }, { x: east, z: middle }], eaves: TOP.studioEaves, peak: TOP.studioPeak, material: "copper" });
  const front = frameOf(plot, "west");
  const { half, top } = STUDIO_DOOR;
  addBox(kit, front, "fin", { x: front.width / 2, bottom: WEST_GRADE - 0.3, top, width: 2 * half, back: -0.05, front: 0.05 });
  addBox(kit, front, "bronze", { x: front.width / 2, bottom: WEST_GRADE, top, width: 0.04, back: 0.05, front: 0.07 });
  addHalfRoundWindow(kit, front, { x: front.width / 2, bottom: top, radius: half });
}
