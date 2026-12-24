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

export const STANLEY_MUSEUM_ID = 123830283;
const FOOT = -17;
const GRADE = -13.85;
export const LEVEL = { first: -10.8, second: -6.45, third: 1.05, top: 7.25 } as const;
const ROOF_DROP = 0.5;
const [WEST, EAST] = [-242.3, -205.9];
const [WING_NORTH, NORTH, SOUTH, WALL_SOUTH] = [288.2, 295.2, 347.6, 353];
const PLAIN = "ironspotBrick";
const STUDDED = "studdedBrick";
const FROSTED = { glass: "frostedGlass", frameMaterial: "door" } as const;
const CLEAR = { glass: "curtainGlass", frameMaterial: "door" } as const;

const UPPER: Plot = { x: [WEST, EAST], z: [NORTH, SOUTH] };
const RECESS: Plot = { x: [-211, EAST], z: [333, SOUTH] };
const BASE_WEST: Plot = { x: [WEST, RECESS.x[0]], z: [WING_NORTH, SOUTH] };
const BASE_EAST: Plot = { x: [RECESS.x[0], EAST], z: [WING_NORTH, RECESS.z[0]] };
const WING: Plot = { x: [WEST, EAST], z: [WING_NORTH, NORTH] };
const EAST_TERRACE: Plot = { x: [-218, EAST], z: [310.2, 314.9] };
const SOUTH_TERRACE: Plot = { x: [-232.5, -219.7], z: [333, SOUTH] };
const STUDIO: Plot = { x: [-226, SOUTH_TERRACE.x[1]], z: [333, 343.5] };
const SKYLINE: readonly PlanPoint[] = [
  { x: WEST, z: NORTH }, { x: EAST, z: NORTH }, { x: EAST, z: EAST_TERRACE.z[0] }, { x: EAST_TERRACE.x[0], z: EAST_TERRACE.z[0] }, { x: EAST_TERRACE.x[0], z: EAST_TERRACE.z[1] }, { x: EAST, z: EAST_TERRACE.z[1] },
  { x: EAST, z: SOUTH }, { x: SOUTH_TERRACE.x[1], z: SOUTH }, { x: SOUTH_TERRACE.x[1], z: SOUTH_TERRACE.z[0] }, { x: SOUTH_TERRACE.x[0], z: SOUTH_TERRACE.z[0] }, { x: SOUTH_TERRACE.x[0], z: SOUTH }, { x: WEST, z: SOUTH },
];
const SKY_EDGE = { north: 0, terraceBack: 3, eastSouthPart: 5, terraceSide: 7, courtBack: 8 } as const;

const PLAZA: Plot = { x: [RECESS.x[0], -197.8], z: [336.4, WALL_SOUTH] };
const FORECOURT: Plot = { x: [RECESS.x[0], EAST + 0.3], z: [RECESS.z[0], PLAZA.z[0]] };
const SOUTH_WALK: Plot = { x: [WEST, RECESS.x[0]], z: [SOUTH, WALL_SOUTH] };
export const STAIR = { top: -197.8, foot: -191.5, z: [336.4, 350], steps: 17 } as const;
const GARDEN_WALL: Plot = { x: [-246, -191.5], z: [WALL_SOUTH, 353.35] };
const GARDEN_WALL_TOP = LEVEL.first + 0.9;
const WALL_PANEL = 2.7;
const STAIR_CHEEK: Plot = { x: [EAST, STAIR.foot], z: [336.1, PLAZA.z[0]] };
const RAILING = 0.95;
const FIN_BAY = 1.55;
const stairMiddle = (STAIR.z[0] + STAIR.z[1]) / 2;

export const stanleyMuseumWalls: readonly Ring[] = [BASE_WEST, BASE_EAST, GARDEN_WALL, { ...STAIR_CHEEK, x: [EAST, STAIR.top] } satisfies Plot].map(ringOf);
export const stanleyMuseumDecks: readonly Deck[] = [
  { points: [{ x: STAIR.foot, y: GRADE, z: stairMiddle }, { x: STAIR.top, y: LEVEL.first, z: stairMiddle }, { x: RECESS.x[0], y: LEVEL.first, z: stairMiddle }], width: STAIR.z[1] - STAIR.z[0], kind: "path" },
  { points: [{ x: STAIR.top, y: LEVEL.first, z: 351.5 }, { x: WEST, y: LEVEL.first, z: 351.5 }], width: 3, kind: "path" },
];

const BANK = { rows: 4, along: 26, from: { x: -204.6, z: 289.5 }, step: { x: 1.55, z: 1.8 } } as const;
export const stanleyMuseumPlants = Array.from({ length: BANK.rows * BANK.along }, (_, index) => {
  const [row, place] = [index % BANK.rows, Math.floor(index / BANK.rows)];
  const shift = ((index * 7) % 5) * 0.14;
  return { x: BANK.from.x + row * BANK.step.x + shift, z: BANK.from.z + (place + (row % 2) / 2) * BANK.step.z - shift, height: 0.45 + ((index * 3) % 4) * 0.1, crownRadius: 0.5 + ((index * 5) % 3) * 0.1, species: "shrub" as const };
});

const gardenFront = frameOf(GARDEN_WALL, "south");
export const STANLEY_MUSEUM_LETTERS: Sign = {
  width: 4, height: 1, color: "#4b4c4e",
  lines: [{ text: "UNIVERSITY OF IOWA", font: "600 84px Futura, 'Century Gothic', sans-serif", baseline: 108 }, { text: "STANLEY MUSEUM OF ART", font: "600 84px Futura, 'Century Gothic', sans-serif", baseline: 212 }],
  matrix: placedIn(gardenFront, gardenFront.width - 3, GARDEN_WALL_TOP - 1.1, 0.03),
};

export function buildStanleyMuseum(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addBase(kit);
  addGalleries(kit);
  addThirdFloor(kit);
  addArrival(kit);
  addGardenWall(kit);
  return kit.build();
}

const addDarkWall = (kit: Kit, plot: Plot, side: Side): void => addPlainWall(kit, frameOf(plot, side), { bottom: FOOT, top: LEVEL.second, material: PLAIN });

function addBase(kit: Kit): void {
  for (const side of ["north", "south", "west", "east"] as const) addDarkWall(kit, BASE_WEST, side);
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
  addFins(kit);
  kit.add("panel", sweepGeometry({ path: cornersOf(WING), closed: true, profile: [{ out: 0, y: LEVEL.second - 0.12 }, { out: 0.06, y: LEVEL.second - 0.12 }, { out: 0.06, y: LEVEL.second + 0.04 }, { out: -0.4, y: LEVEL.second + 0.04 }] }));
  addPlane(kit, { outline: cornersOf(WING), height: LEVEL.second, material: "roof", facing: "up" });
}

function addFins(kit: Kit): void {
  const frame = frameOf(BASE_WEST, "west");
  const [left, right] = [NORTH - WING_NORTH, frame.width];
  const count = Math.round((right - left) / FIN_BAY);
  const top = LEVEL.second - 0.02;
  addBox(kit, frame, "bronze", { x: (left + right) / 2, bottom: GRADE + 0.35, top, width: right - left, back: 0, front: 0.12 });
  addBox(kit, frame, "concrete", { x: (left + right) / 2, bottom: FOOT, top: GRADE + 0.35, width: right - left, back: 0, front: 0.2 });
  for (let fin = 0; fin <= count; fin++) addBox(kit, frame, "door", { x: left + ((right - left) * fin) / count, bottom: GRADE + 0.35, top, width: 0.06, back: 0.12, front: 0.34 });
  for (const level of [-11.6, -9]) addBox(kit, frame, "door", { x: (left + right) / 2, bottom: level, top: level + 0.03, width: right - left, back: 0.12, front: 0.14 });
}

function addGalleries(kit: Kit): void {
  const { second, third } = LEVEL;
  const west = frameOf(UPPER, "west");
  const south = frameOf(UPPER, "south");
  for (const side of ["north", "east", "south"] as const) addPlainWall(kit, frameOf(UPPER, side), { bottom: second, top: third, material: STUDDED });
  addBox(kit, south, PLAIN, { x: 19.65, bottom: second, top: third, width: 5.9, back: 0, front: 0.02 });
  addPlainWall(kit, west, { bottom: second, top: second + 3.6, material: STUDDED });
  addPlainWall(kit, west, { bottom: second + 3.6, top: third, material: PLAIN });
  addPlane(kit, { outline: cornersOf(UPPER), height: third, material: "roof", facing: "up" });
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
  const top = LEVEL.top - 1.4;
  const south = frameOf(STUDIO, "south");
  for (const side of ["south", "west"] as const) addPlainWall(kit, frameOf(STUDIO, side), { bottom: LEVEL.third, top, material: PLAIN });
  addCurtain(kit, south, { left: 0.3, right: south.width, bottom: LEVEL.third + 0.05, top: top - 0.15, columns: 6, rows: 2, ...CLEAR });
  addPlane(kit, { outline: cornersOf(STUDIO), height: top, material: "darkRoof", facing: "up" });
}

function addTerraceRailings(kit: Kit): void {
  const spans = [{ frame: frameOf(EAST_TERRACE, "east"), panels: 3 }, { frame: frameOf(SOUTH_TERRACE, "south"), panels: 8 }];
  for (const { frame, panels } of spans) addCurtain(kit, frame, { left: 0, right: frame.width, bottom: LEVEL.third, top: LEVEL.third + RAILING, columns: panels, rows: 1, glass: "frostedGlass", frameMaterial: "steel" });
}

function addArrival(kit: Kit): void {
  const { first } = LEVEL;
  for (const plot of [PLAZA, FORECOURT, SOUTH_WALK]) {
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
  for (const side of ["north", "east", "south", "west"] as const) addPlainWall(kit, frameOf(GARDEN_WALL, side), { bottom: FOOT, top: GARDEN_WALL_TOP, material: "concrete" });
  addPlane(kit, { outline: cornersOf(GARDEN_WALL), height: GARDEN_WALL_TOP, material: "concrete", facing: "up" });
  const joints = Math.floor(gardenFront.width / WALL_PANEL);
  for (let joint = 1; joint <= joints; joint++) addBox(kit, gardenFront, "fin", { x: joint * WALL_PANEL, bottom: FOOT, top: GARDEN_WALL_TOP, width: 0.02, back: 0, front: 0.006 });
}
