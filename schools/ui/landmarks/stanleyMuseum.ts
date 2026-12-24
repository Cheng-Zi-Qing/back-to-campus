import type { BufferGeometry } from "three";
import { addSlopedBar } from "../../../src/architecture/balustrade";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { placedIn, sweepGeometry } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { edgesOf } from "../../../src/architecture/slabRoof";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";
import { BASE_EAST, BASE_WEST, CLEAR, COURT, EAST, EAST_TERRACE, FOOT, FROSTED, GRADE, LEVEL, NORTH, PLAIN, RAILING, RECESS, SOUTH, SOUTH_TERRACE, STUDDED, STUDIO, UPPER, WALL_SOUTH, WEST, WING, WING_YARD } from "./stanleyMuseumPlan";
import { addWestSide } from "./stanleyMuseumWest";

export { LEVEL } from "./stanleyMuseumPlan";
export const STANLEY_MUSEUM_ID = 123830283;
const ROOF_DROP = 0.5;
const SKYLINE: readonly PlanPoint[] = [
  { x: WEST, z: NORTH }, { x: EAST, z: NORTH }, { x: EAST, z: EAST_TERRACE.z[0] }, { x: EAST_TERRACE.x[0], z: EAST_TERRACE.z[0] }, { x: EAST_TERRACE.x[0], z: EAST_TERRACE.z[1] }, { x: EAST, z: EAST_TERRACE.z[1] },
  { x: EAST, z: SOUTH }, { x: SOUTH_TERRACE.x[1], z: SOUTH }, { x: SOUTH_TERRACE.x[1], z: SOUTH_TERRACE.z[0] }, { x: SOUTH_TERRACE.x[0], z: SOUTH_TERRACE.z[0] }, { x: SOUTH_TERRACE.x[0], z: SOUTH }, { x: WEST, z: SOUTH },
];
const SKY_EDGE = { north: 0, terraceBack: 3, eastSouthPart: 5, terraceSide: 7, courtBack: 8, west: 11 } as const;

const PLAZA: Plot = { x: [RECESS.x[0], -197.8], z: [336.4, 350.6] };
const FORECOURT: Plot = { x: [RECESS.x[0], EAST + 0.3], z: [RECESS.z[0], PLAZA.z[0]] };
const SOUTH_BED: Plot = { x: [WEST, RECESS.x[0]], z: [SOUTH, WALL_SOUTH] };
const PLAZA_BED: Plot = { x: PLAZA.x, z: [PLAZA.z[1], WALL_SOUTH] };
export const STAIR = { top: -197.8, foot: -191.5, z: [336.4, 350], steps: 11 } as const;
const GARDEN_WALL: Plot = { x: [-246, -193.3], z: [WALL_SOUTH, 353.35] };
const GARDEN_WALL_TOP = LEVEL.first + 1.2;
const LOW_WALL = { x: [-210, -198], drop: 0.95 } as const;
const WALL_PANEL = 2.7;
const STAIR_CHEEK: Plot = { x: [EAST, STAIR.foot], z: [336.1, PLAZA.z[0]] };
const stairMiddle = (STAIR.z[0] + STAIR.z[1]) / 2;

export const stanleyMuseumWalls: readonly Ring[] = [BASE_WEST, BASE_EAST, GARDEN_WALL, SOUTH_BED, PLAZA_BED, { ...STAIR_CHEEK, x: [EAST, STAIR.top] } satisfies Plot].map(ringOf);
export const stanleyMuseumDecks: readonly Deck[] = [
  { points: [{ x: STAIR.foot, y: GRADE, z: stairMiddle }, { x: STAIR.top, y: LEVEL.first, z: stairMiddle }, { x: RECESS.x[0], y: LEVEL.first, z: stairMiddle }], width: STAIR.z[1] - STAIR.z[0], kind: "path" },
];

const BANK = { rows: 4, along: 26, from: { x: -204.6, z: 289.5 }, step: { x: 1.55, z: 1.8 } } as const;
const bankShrubs = Array.from({ length: BANK.rows * BANK.along }, (_, index) => {
  const [row, place] = [index % BANK.rows, Math.floor(index / BANK.rows)];
  const shift = ((index * 7) % 5) * 0.14;
  return { x: BANK.from.x + row * BANK.step.x + shift, z: BANK.from.z + (place + (row % 2) / 2) * BANK.step.z - shift, height: 0.45 + ((index * 3) % 4) * 0.1, crownRadius: 0.5 + ((index * 5) % 3) * 0.1, species: "shrub" as const };
});

const WEST_ROW = [324, 328.4, 332.6, 336.8, 341].map((z, index) => ({ x: -246.6, z, height: [4.6, 5, 5.4, 5.6, 5][index] ?? 5, crownRadius: 1.25, species: "honeylocust" as const }));
const WALL_BED = { count: 34, pitch: 1.55 } as const;
const wallShrubs = Array.from({ length: WALL_BED.count }, (_, index) => ({ x: GARDEN_WALL.x[0] + 0.8 + index * WALL_BED.pitch, z: 354.4 + ((index * 7) % 5) * 0.2, height: 0.6 + ((index * 3) % 4) * 0.12, crownRadius: 0.75, species: "shrub" as const }));
export const stanleyMuseumPlants = [...bankShrubs, ...WEST_ROW, ...wallShrubs];

const gardenFront = frameOf(GARDEN_WALL, "south");
export const STANLEY_MUSEUM_LETTERS: Sign = {
  width: 3.2, height: 0.8, color: "#4b4c4e",
  lines: [{ text: "UNIVERSITY OF IOWA", font: "600 84px Futura, 'Century Gothic', sans-serif", baseline: 108 }, { text: "STANLEY MUSEUM OF ART", font: "600 84px Futura, 'Century Gothic', sans-serif", baseline: 212 }],
  matrix: placedIn(gardenFront, gardenFront.width - 2.3, GARDEN_WALL_TOP - 1, 0.03),
};

export function buildStanleyMuseum(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addBase(kit);
  addWestSide(kit);
  addGalleries(kit);
  addThirdFloor(kit);
  addArrival(kit);
  addGardenWall(kit);
  return kit.build();
}

const addDarkWall = (kit: Kit, plot: Plot, side: Side): void => addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top: LEVEL.second, material: PLAIN });

function addBase(kit: Kit): void {
  for (const side of ["north", "south", "east"] as const) addDarkWall(kit, BASE_WEST, side);
  for (const side of ["north", "east", "south"] as const) addDarkWall(kit, BASE_EAST, side);
  const head = LEVEL.second - 0.05;
  const east = frameOf(BASE_EAST, "east");
  const lobby = 13.3;
  addCurtain(kit, east, { left: 0, right: lobby, bottom: LEVEL.first, top: head, columns: 10, rows: 3, ...CLEAR });
  addCurtain(kit, east, { left: lobby, right: east.width - 0.6, bottom: LEVEL.first + 0.45, top: head, columns: 30, rows: 1, ...FROSTED });
  addBox(kit, east, "door", { x: (lobby + east.width - 0.6) / 2, bottom: head - 1.1, top: head - 1.03, width: east.width - 0.6 - lobby, back: 0.08, front: 0.15 });
  const recessSide = frameOf(BASE_EAST, "south");
  addCurtain(kit, recessSide, { left: 0, right: recessSide.width, bottom: LEVEL.first, top: head, columns: 4, rows: 3, ...CLEAR });
  const back = frameOf(RECESS, "west");
  const inner = { ...frameOf(BASE_WEST, "east") };
  addCurtain(kit, inner, { left: 0, right: back.width, bottom: LEVEL.first, top: head, columns: 10, rows: 3, ...CLEAR });
  for (const x of [5.2, 8.2]) addGlassDoors(kit, inner, { x, floor: LEVEL.first });
  const south = frameOf(BASE_WEST, "south");
  addCurtain(kit, south, { left: 16.7, right: 22.6, bottom: LEVEL.first, top: head, columns: 5, rows: 2, ...FROSTED });
  addCurtain(kit, south, { left: 22.6, right: south.width, bottom: LEVEL.first, top: head, columns: 6, rows: 2, ...CLEAR });
  kit.add("panel", sweepGeometry({ path: cornersOf(WING), closed: true, profile: [{ out: 0, y: LEVEL.second - 0.12 }, { out: 0.06, y: LEVEL.second - 0.12 }, { out: 0.06, y: LEVEL.second + 0.04 }, { out: -0.4, y: LEVEL.second + 0.04 }] }));
  addPlane(kit, { outline: cornersOf({ x: [WING_YARD.x[1], EAST], z: WING.z }), height: LEVEL.second, material: "roof", facing: "up" });
  addPlane(kit, { outline: cornersOf(WING_YARD), height: GRADE + 0.1, material: "concrete", facing: "up" });
  for (const wall of [frameOf({ x: WING_YARD.x, z: [WING.z[0], WING_YARD.z[0]] }, "south"), frameOf({ x: [WEST, WING_YARD.x[0]], z: WING_YARD.z }, "east"), frameOf({ x: [WING_YARD.x[1], EAST], z: WING_YARD.z }, "west"), frameOf({ x: WING_YARD.x, z: UPPER.z }, "north")]) addPlainWall(kit, wall, { bottom: GRADE, top: LEVEL.second, material: PLAIN });
}

const aroundCourt: readonly Plot[] = [
  { x: [WEST, COURT.x[0]], z: UPPER.z }, { x: [COURT.x[0], EAST], z: [NORTH, COURT.z[0]] },
  { x: [COURT.x[1], EAST], z: [COURT.z[0], SOUTH] }, { x: COURT.x, z: [COURT.z[1], SOUTH] },
];

function addGalleries(kit: Kit): void {
  const { second, third } = LEVEL;
  const south = frameOf(UPPER, "south");
  for (const side of ["north", "east", "south", "west"] as const) addPlainWall(kit, frameOf(UPPER, side), { bottom: second, top: third, material: STUDDED });
  addBox(kit, south, PLAIN, { x: 19.65, bottom: second, top: third, width: 5.9, back: 0, front: 0.02 });
  for (const plot of aroundCourt) addPlane(kit, { outline: cornersOf(plot), height: third, material: "roof", facing: "up" });
  addPlane(kit, { outline: cornersOf(RECESS), height: second, material: "wood", facing: "down" });
  for (const x of [-209.7, -207.2]) for (const z of [335, 338.5, 342, 345.5]) addPlane(kit, { outline: cornersOf({ x: [x - 0.08, x + 0.08], z: [z - 0.08, z + 0.08] }), height: second - 0.02, material: "downlight", facing: "down" });
}

function addThirdFloor(kit: Kit): void {
  const { third, top } = LEVEL;
  const glazing = { bottom: third + 0.05, top: top - 0.12 } as const;
  edgesOf(SKYLINE).forEach((frame, index) => {
    addPlainWall(kit, frame, { bottom: third, top, material: PLAIN });
    const { width } = frame;
    if (index === SKY_EDGE.north) addCurtain(kit, frame, { left: 0, right: 12, ...glazing, columns: 12, rows: 2, ...FROSTED });
    if (index === SKY_EDGE.north + 1) addCurtain(kit, frame, { left: width - 6.8, right: width, ...glazing, columns: 7, rows: 2, ...FROSTED });
    if (index === SKY_EDGE.west) addCurtain(kit, frame, { left: 24.6, right: 51.2, ...glazing, columns: 21, rows: 2, ...FROSTED });
    if (index === SKY_EDGE.eastSouthPart + 1) addCurtain(kit, frame, { left: 0, right: 2.9, ...glazing, columns: 3, rows: 2, ...FROSTED });
    if (index === SKY_EDGE.terraceBack || index === SKY_EDGE.courtBack) addCurtain(kit, frame, { left: 0, right: width, bottom: third + 0.05, top: third + 4.2, columns: Math.round(width), rows: 2, ...CLEAR });
    if (index === SKY_EDGE.terraceSide) addCurtain(kit, frame, { left: 0, right: width, ...glazing, columns: 14, rows: 2, ...FROSTED });
  });
  const outline = SKYLINE;
  kit.add(PLAIN, sweepGeometry({ path: outline, closed: true, profile: [{ out: -0.4, y: top }, { out: -0.4, y: top - ROOF_DROP }] }));
  kit.add("door", sweepGeometry({ path: outline, closed: true, profile: [{ out: 0, y: top - 0.1 }, { out: 0.05, y: top - 0.1 }, { out: 0.05, y: top + 0.03 }, { out: -0.45, y: top + 0.03 }] }));
  addPlane(kit, { outline, height: top - ROOF_DROP, material: "roof", facing: "up" });
  addStudio(kit);
  addTerraceRailings(kit);
}

function addStudio(kit: Kit): void {
  const { second, third, top } = LEVEL;
  for (const side of ["south", "west", "north"] as const) {
    const wall = frameOf(STUDIO, side);
    addPlainWall(kit, wall, { bottom: third, top, material: PLAIN });
    addCurtain(kit, wall, { left: 0.1, right: wall.width - 0.1, bottom: third + 0.05, top: top - 0.3, columns: Math.round(wall.width / 1.05), rows: 2, ...CLEAR });
  }
  addPlane(kit, { outline: cornersOf(STUDIO), height: top, material: "roof", facing: "up" });
  addPlane(kit, { outline: cornersOf(COURT), height: second + 0.05, material: "roof", facing: "up" });
  const [left, right] = COURT.x;
  for (const wall of [frameOf({ x: [WEST, left], z: COURT.z }, "east"), frameOf({ x: [right, EAST], z: COURT.z }, "west"), frameOf({ x: COURT.x, z: [NORTH, COURT.z[0]] }, "south"), frameOf(STUDIO, "north")]) {
    addPlainWall(kit, wall, { bottom: second, top: third, material: PLAIN });
    addCurtain(kit, wall, { left: 0, right: wall.width, bottom: second + 0.1, top: third - 0.5, columns: 5, rows: 2, ...CLEAR });
  }
}

function addTerraceRailings(kit: Kit): void {
  const spans = [{ frame: frameOf(EAST_TERRACE, "east"), panels: 3 }, { frame: frameOf(SOUTH_TERRACE, "south"), panels: 8 }, { frame: frameOf({ x: [WEST, COURT.x[0]], z: COURT.z }, "east"), panels: 5 }];
  for (const { frame, panels } of spans) addCurtain(kit, frame, { left: 0, right: frame.width, bottom: LEVEL.third, top: LEVEL.third + RAILING, columns: panels, rows: 1, glass: "seaFrostedGlass", frameMaterial: "steel" });
}

function addArrival(kit: Kit): void {
  const { first } = LEVEL;
  for (const plot of [SOUTH_BED, PLAZA_BED]) {
    for (const side of ["north", "east", "south", "west"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top: first - 0.2, material: "concrete" });
    addPlane(kit, { outline: cornersOf(plot), height: first - 0.2, material: "bronze", facing: "up" });
  }
  for (const plot of [PLAZA, FORECOURT]) {
    for (const side of ["north", "east", "south", "west"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top: first, material: "concrete" });
    addPlane(kit, { outline: cornersOf(plot), height: first, material: "concrete", facing: "up" });
  }
  const riser = (first - GRADE) / STAIR.steps;
  const tread = (STAIR.foot - STAIR.top) / STAIR.steps;
  const front = frameOf({ x: [RECESS.x[0], STAIR.top], z: STAIR.z }, "east");
  const middle = front.width / 2;
  for (let step = 1; step < STAIR.steps; step++) addBox(kit, front, "concrete", { x: middle, bottom: FOOT, top: first - step * riser, width: front.width, back: (step - 1) * tread, front: step * tread });
  for (const x of [0.4, 4.6, 9, front.width - 0.4]) addStairRail(kit, x, { riser, tread });
  addPlainWall(kit, frameOf(STAIR_CHEEK, "north"), { bottom: FOOT, top: first, material: "concrete" });
  const landing = frameOf(PLAZA, "north");
  addCurtain(kit, landing, { left: 0, right: STAIR.top - EAST, bottom: first, top: first + RAILING, columns: 4, rows: 1, glass: "clearGlass", frameMaterial: "steel" });
}

function addStairRail(kit: Kit, x: number, { riser, tread }: Readonly<{ riser: number; tread: number }>): void {
  const z = STAIR.z[1] - x;
  const [from, to] = [{ x: STAIR.top, y: LEVEL.first, z }, { x: STAIR.foot, y: GRADE, z }];
  addSlopedBar((geometry, placement) => kit.add("steel", geometry, placement), { from, to, bottom: RAILING - 0.05, top: RAILING, thickness: 0.05 });
  const front = frameOf({ x: [RECESS.x[0], STAIR.top], z: STAIR.z }, "east");
  for (let step = 0; step <= STAIR.steps; step += 4) addBox(kit, front, "steel", { x, bottom: LEVEL.first - (step + 1) * riser, top: LEVEL.first - step * riser + RAILING - 0.03, width: 0.05, back: step * tread, front: step * tread + 0.05 });
}

function addGardenWall(kit: Kit): void {
  const [from, to] = GARDEN_WALL.x;
  const pieces = [{ x: [from, LOW_WALL.x[0]], top: GARDEN_WALL_TOP }, { x: LOW_WALL.x, top: GARDEN_WALL_TOP - LOW_WALL.drop }, { x: [LOW_WALL.x[1], to], top: GARDEN_WALL_TOP }] as const;
  for (const { x, top } of pieces) {
    const plot: Plot = { x, z: GARDEN_WALL.z };
    for (const side of ["north", "east", "south", "west"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top, material: "concrete" });
    addPlane(kit, { outline: cornersOf(plot), height: top, material: "concrete", facing: "up" });
  }
  const guard = frameOf({ x: LOW_WALL.x, z: [WALL_SOUTH, WALL_SOUTH + 0.2] }, "south");
  addCurtain(kit, guard, { left: 0, right: guard.width, bottom: GARDEN_WALL_TOP - LOW_WALL.drop, top: GARDEN_WALL_TOP, columns: 4, rows: 1, glass: "seaFrostedGlass", frameMaterial: "steel" });
  const joints = Math.floor(gardenFront.width / WALL_PANEL);
  for (let joint = 1; joint <= joints; joint++) {
    addBox(kit, gardenFront, "fin", { x: joint * WALL_PANEL, bottom: FOOT, top: GARDEN_WALL_TOP - LOW_WALL.drop, width: 0.02, back: 0, front: 0.006 });
    for (const across of [0.6, 2.1]) for (const down of [1.25, 2.1]) addBox(kit, gardenFront, "fin", { x: joint * WALL_PANEL - across, bottom: GARDEN_WALL_TOP - down - 0.04, top: GARDEN_WALL_TOP - down + 0.04, width: 0.08, back: 0, front: 0.008 });
  }
}
