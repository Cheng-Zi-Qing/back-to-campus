import type { BufferGeometry } from "three";
import { addBalustradeRun, addSlopedBar } from "../../../src/architecture/balustrade";
import { addBrickPilaster, addDeepCornice } from "../../../src/architecture/brickOrder";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addIonicColumn, addSplayedLintel, addUrn, addWoodRailing } from "../../../src/architecture/georgian";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addDormer, addPitchedRoof } from "../../../src/architecture/pitchedRoof";
import { addGablePeak } from "../../../src/architecture/romanesque";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

export const PRESIDENTS_RESIDENCE_ID = 117239886;
const BRICK = "redBrick";
const STONE = "precast";
const WHITE = "paleMetal";
const ROOF = "slateRoof";
const FOOT = 6.4;
const FLOOR = 9.3;
const EAVES = 15.7;
const DOOR_X = 160.27;

const MAIN = { x: [151.75, 168.8], z: [-779.9, -769.1] } as const satisfies Plot;
const MIDDLE = { x: [168.8, 176.4], z: [-779.15, -769.88] } as const satisfies Plot;
const LINK = { x: [176.4, 178], z: [-777.5, -771.2] } as const satisfies Plot;
const EAST = { x: [178, 190], z: [-778.95, -769.68] } as const satisfies Plot;
const REAR = { x: [156.15, 164.4], z: [-782.6, -779.9] } as const satisfies Plot;
const SUNROOM = { x: [147.9, 151.75], z: [-778.95, -770.37] } as const satisfies Plot;
const PORCH = { x: [156.42, 164.13], z: [-769.1, -764.43] } as const satisfies Plot;
const EAST_EAVES = 14.3;

export const presidentsResidenceWalls: readonly Ring[] = [MAIN, MIDDLE, LINK, EAST, REAR, SUNROOM, PORCH].map(ringOf);

export function buildPresidentsResidence(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addMainHouse(kit);
  addMiddleWing(kit);
  addEastWing(kit);
  addRearWing(kit);
  addRoofs(kit);
  addChimneys(kit);
  addSunroom(kit);
  addPortico(kit);
  addFrontDoor(kit);
  addFrontSteps(kit);
  return kit.build();
}

const UPSTAIRS = { bottom: 13.4, height: 1.5 } as const;
const DOWNSTAIRS = { bottom: 9.98, height: 1.62 } as const;
const WINDOW_WIDTH = 0.98;
type Storey = Readonly<{ bottom: number; height: number }>;
type BrickWall = Readonly<{ top: number; spots: readonly Readonly<{ x: number; storey: Storey }>[] }>;
const bothStoreys = (centers: readonly number[]): BrickWall["spots"] => centers.flatMap((x) => [UPSTAIRS, DOWNSTAIRS].map((storey) => ({ x, storey })));

function addBrickWall(kit: Kit, frame: FacadeFrame, { top, spots }: BrickWall): void {
  const windows = spots.map(({ x, storey }): WindowSpot => ({ opening: { x, bottom: storey.bottom, width: WINDOW_WIDTH, height: storey.height }, panes: [3, 4] }));
  addWindowedWall(kit, frame, { foot: FOOT, top, wall: BRICK, trim: WHITE, windows });
  for (const { opening: { x, bottom, width, height } } of windows) {
    addSplayedLintel(kit, frame, { x, bottom: bottom + height + 0.14, width: width + 0.28, high: 0.26, splay: 0.1, stone: STONE });
    addBox(kit, frame, STONE, { x, bottom: bottom - 0.14, top: bottom, width: width + 0.4, back: 0, front: 0.12 });
  }
  const middle = frame.width / 2;
  addBox(kit, frame, STONE, { x: middle, bottom: FLOOR - 0.28, top: FLOOR - 0.02, width: frame.width, back: 0, front: 0.1 });
  for (const level of [12.15, 12.6]) addBox(kit, frame, BRICK, { x: middle, bottom: level, top: level + 0.14, width: frame.width, back: 0, front: 0.05 });
}

const FRONT_OFFSETS = [-6.7, -4.95, -2.35, 2.33, 4.85, 6.6] as const;

function addMainHouse(kit: Kit): void {
  const front = frameOf(MAIN, "south");
  const door = DOOR_X - MAIN.x[0];
  addBrickWall(kit, front, { top: EAVES, spots: [...bothStoreys(FRONT_OFFSETS.map((offset) => door + offset)), { x: door, storey: UPSTAIRS }] });
  addBrickWall(kit, frameOf(MAIN, "north"), { top: EAVES, spots: bothStoreys([1.6, 3, 14.2, 15.6]) });
  for (const side of ["east", "west"] as const) addEndWall(kit, frameOf(MAIN, side));
  addEavesCornice(kit, front);
  addEavesCornice(kit, frameOf(MAIN, "north"));
  for (const x of [1, front.width - 0.35]) addDownpipe(kit, front, x);
}

const GABLE_PEAK = 20.2;

function addEndWall(kit: Kit, frame: FacadeFrame): void {
  addPlainWall(kit, frame, { bottom: FOOT, top: EAVES + 0.45, material: BRICK });
  addGablePeak(kit, frame, { base: EAVES + 0.45, peak: GABLE_PEAK, wall: BRICK, coping: STONE });
  for (const x of [0, frame.width]) addBox(kit, frame, STONE, { x: x + (x === 0 ? 0.05 : -0.05), bottom: EAVES + 0.02, top: EAVES + 0.75, width: 0.95, back: -0.4, front: 0.06 });
}

const CORNICE_HIGH = 0.45;
const DENTIL = { spacing: 0.42, width: 0.17 } as const;

function addEavesCornice(kit: Kit, frame: FacadeFrame, eaves: number = EAVES): void {
  addDeepCornice(kit, frame, { left: 0, right: frame.width, bottom: eaves - CORNICE_HIGH, top: eaves, reach: 0.5, back: 0, stone: WHITE, coping: WHITE });
  const count = Math.round(frame.width / DENTIL.spacing);
  for (let index = 0; index < count; index++) addBox(kit, frame, WHITE, { x: ((index + 0.5) * frame.width) / count, bottom: eaves - CORNICE_HIGH, top: eaves - CORNICE_HIGH + 0.12, width: DENTIL.width, back: 0, front: 0.34 });
}

function addDownpipe(kit: Kit, frame: FacadeFrame, x: number): void {
  addBox(kit, frame, WHITE, { x, bottom: 8, top: EAVES - 0.55, width: 0.1, back: -0.06, front: 0.16 });
}

const LANDING: Storey = { bottom: 12.75, height: 1.5 };

function addMiddleWing(kit: Kit): void {
  const front = frameOf(MIDDLE, "south");
  addBrickWall(kit, front, { top: EAVES, spots: [2.1, 5.5].flatMap((x) => [{ x, storey: LANDING }, { x, storey: DOWNSTAIRS }]) });
  addBrickWall(kit, frameOf(MIDDLE, "north"), { top: EAVES, spots: bothStoreys([2.1, 5.5]) });
  const end = frameOf(MIDDLE, "east");
  addPlainWall(kit, end, { bottom: FOOT, top: EAVES + 0.35, material: BRICK });
  addGablePeak(kit, end, { base: EAVES + 0.35, peak: 19.45, wall: BRICK, coping: STONE });
  for (const side of ["south", "north"] as const) addEavesCornice(kit, frameOf(MIDDLE, side));
  addDownpipe(kit, front, 3.8);
}

function addEastWing(kit: Kit): void {
  for (const side of ["south", "north"] as const) {
    addPlainWall(kit, frameOf(LINK, side), { bottom: FOOT, top: EAST_EAVES, material: BRICK });
    const frame = frameOf(EAST, side);
    addBrickWall(kit, frame, { top: EAST_EAVES, spots: [1.8, 4.6, 7.4, 10.2].map((x) => ({ x, storey: DOWNSTAIRS })) });
    addEavesCornice(kit, frame, EAST_EAVES);
  }
  addPlainWall(kit, frameOf(EAST, "west"), { bottom: FOOT, top: EAST_EAVES, material: BRICK });
  const end = frameOf(EAST, "east");
  addBrickWall(kit, end, { top: EAST_EAVES + 0.35, spots: [2.6, 6.7].map((x) => ({ x, storey: DOWNSTAIRS })) });
  addGablePeak(kit, end, { base: EAST_EAVES + 0.35, peak: 17.95, wall: BRICK, coping: STONE });
}

function addRearWing(kit: Kit): void {
  const back = frameOf(REAR, "north");
  addBrickWall(kit, back, { top: EAVES, spots: bothStoreys([1.7, back.width / 2, back.width - 1.7]) });
  addGablePeak(kit, back, { base: EAVES, peak: 18.45, wall: BRICK, coping: WHITE });
  for (const side of ["east", "west"] as const) addPlainWall(kit, frameOf(REAR, side), { bottom: FOOT, top: EAVES, material: BRICK });
}

const EAVES_OUT = 0.5;
const DORMER = { width: 1.55, front: -770.35, back: -773.6 } as const;

function addRoofs(kit: Kit): void {
  const roof = ({ x, z }: Plot, eaves: number, peak: number): void =>
    addPitchedRoof(kit, { plot: { x, z: [z[0] - EAVES_OUT, z[1] + EAVES_OUT] }, ridge: "x", eaves: eaves + 0.04, peak, overhang: 0, material: ROOF });
  roof(MAIN, EAVES, 19.9);
  roof(MIDDLE, EAVES, 19.35);
  roof({ x: [LINK.x[0], EAST.x[1]], z: EAST.z }, EAST_EAVES, 17.85);
  addPitchedRoof(kit, { plot: { x: REAR.x, z: [REAR.z[0] - 0.1, -775.5] }, ridge: "z", eaves: EAVES + 0.1, peak: 18.6, overhang: 0.35, material: ROOF });
  for (const x of [155.45, DOOR_X, 165.1]) {
    addDormer(kit, { plot: { x: [x - DORMER.width / 2, x + DORMER.width / 2], z: [DORMER.back, DORMER.front] }, side: "south", foot: 16.35, top: 18.05, peak: 18.8, roof: ROOF });
  }
}

const CHIMNEYS: readonly Readonly<{ plot: Plot; top: number }>[] = [
  { plot: { x: [151.35, 152.35], z: [-777, -774] }, top: 21 },
  { plot: { x: [168.2, 169.2], z: [-777, -772] }, top: 21 },
  { plot: { x: [175.3, 176.2], z: [-777.2, -775.8] }, top: 20.5 },
];

function addChimneys(kit: Kit): void {
  for (const { plot, top } of CHIMNEYS) {
    for (const side of ["north", "south", "east", "west"] as const) {
      const frame = frameOf(plot, side);
      addPlainWall(kit, frame, { bottom: 16, top, material: BRICK });
      addBox(kit, frame, BRICK, { x: frame.width / 2, bottom: top - 0.42, top: top - 0.12, width: frame.width + 0.16, back: -0.1, front: 0.08 });
      addBox(kit, frame, STONE, { x: frame.width / 2, bottom: top - 0.12, top, width: frame.width + 0.24, back: -0.2, front: 0.12 });
    }
    addPlane(kit, { outline: cornersOf(plot), height: top - 0.05, material: "darkRoof", facing: "up" });
  }
}

const SUNROOM_DECK = 15.45;
const SUNROOM_STOREYS = [{ bottom: 9.65, height: 2.1 }, { bottom: 12.65, height: 2.05 }] as const;

function addSunroom(kit: Kit): void {
  for (const side of ["south", "west", "north"] as const satisfies readonly Side[]) {
    const frame = frameOf(SUNROOM, side);
    const count = side === "west" ? 5 : 2;
    const pitch = frame.width / count;
    const centers = Array.from({ length: count }, (_, index) => (index + 0.5) * pitch);
    const windows = SUNROOM_STOREYS.flatMap(({ bottom, height }) => centers.map((x): WindowSpot => ({ opening: { x, bottom, width: pitch - 0.52, height }, panes: [4, 4] })));
    addPlainWall(kit, frame, { bottom: FOOT, top: FLOOR - 0.02, material: BRICK });
    addWindowedWall(kit, frame, { foot: FLOOR - 0.02, top: SUNROOM_DECK, wall: WHITE, trim: WHITE, windows });
    for (const { bottom, height } of SUNROOM_STOREYS) {
      for (let index = 0; index <= count; index++) addIonicColumn(kit, frame, { x: Math.min(frame.width - 0.14, Math.max(0.14, index * pitch)), out: 0.2, floor: bottom - 0.1, top: bottom + height + 0.2, radius: 0.12, stone: WHITE });
    }
    for (const [bottom, top] of [[11.95, 12.55], [14.9, SUNROOM_DECK]] as const) addDeepCornice(kit, frame, { left: -0.4, right: frame.width + 0.4, bottom, top, reach: 0.45, back: 0, stone: WHITE, coping: WHITE });
    addWoodRailing(kit, frame, { left: 0, right: frame.width, floor: SUNROOM_DECK, height: 0.92, material: WHITE });
  }
  addPlane(kit, { outline: cornersOf(SUNROOM), height: SUNROOM_DECK - 0.02, material: "roof", facing: "up" });
}

const COLUMN_OFFSETS = [-3.4, -1.2, 1.2, 3.4] as const;
const BEAM = { bottom: 14.75, top: 16 } as const;
const COLUMN_RADIUS = 0.29;
const COLUMN_SETBACK = 0.55;

function addPortico(kit: Kit): void {
  const front = frameOf(PORCH, "south");
  const door = DOOR_X - PORCH.x[0];
  for (const offset of COLUMN_OFFSETS) addIonicColumn(kit, front, { x: door + offset, out: -COLUMN_SETBACK, floor: FLOOR, top: BEAM.bottom, radius: COLUMN_RADIUS, stone: WHITE });
  const wall = frameOf(MAIN, "south");
  for (const offset of [COLUMN_OFFSETS[0], COLUMN_OFFSETS[3]]) addBrickPilaster(kit, wall, { x: DOOR_X - MAIN.x[0] + offset, width: 0.5, foot: FLOOR, shaft: FLOOR + 0.35, neck: BEAM.bottom - 0.35, top: BEAM.bottom, out: 0.12, brick: WHITE, stone: WHITE });
  for (const side of ["south", "east", "west"] as const) {
    const frame = frameOf(PORCH, side);
    addBox(kit, frame, WHITE, { x: frame.width / 2, bottom: BEAM.bottom, top: BEAM.top - 0.4, width: frame.width - 0.4, back: -0.9, front: -0.2 });
    addEavesCornice(kit, frame, BEAM.top);
    addPlainWall(kit, frame, { bottom: FOOT, top: FLOOR - 0.28, material: BRICK });
    addBox(kit, frame, STONE, { x: frame.width / 2, bottom: FLOOR - 0.28, top: FLOOR, width: frame.width + 0.16, back: -0.6, front: 0.08 });
  }
  const outline = cornersOf(PORCH);
  addPlane(kit, { outline, height: BEAM.top - 0.02, material: "roof", facing: "up" });
  addPlane(kit, { outline, height: BEAM.bottom + 0.2, material: WHITE, facing: "down" });
  addPlane(kit, { outline, height: FLOOR - 0.01, material: STONE, facing: "up" });
  addRoofBalustrade(kit);
}

function addRoofBalustrade(kit: Kit): void {
  const [y, z] = [BEAM.top, PORCH.z[1] - COLUMN_SETBACK + 0.1];
  const posts = COLUMN_OFFSETS.map((offset) => ({ x: DOOR_X + offset, y, z }));
  const add: Parameters<typeof addBalustradeRun>[0] = (geometry, placement) => kit.add(WHITE, geometry, placement);
  posts.slice(1).forEach((to, index) => addBalustradeRun(add, { from: posts[index] ?? to, to, pedestals: index === posts.length - 2 ? "both" : "start" }));
  for (const post of [posts[0], posts.at(-1)]) if (post !== undefined) addBalustradeRun(add, { from: { ...post, z: MAIN.z[1] - 0.2 }, to: post, pedestals: "none" });
  for (const { x } of posts) addUrn(kit, { x, y: y + 1, z }, { height: 0.62, stone: WHITE });
}

const DOORCASE = { half: 1.1, out: 0.5, top: 12.45, springing: 11.85 } as const;

function addFrontDoor(kit: Kit): void {
  const frame = frameOf({ x: [DOOR_X - DOORCASE.half, DOOR_X + DOORCASE.half], z: [MAIN.z[1], MAIN.z[1] + DOORCASE.out] }, "south");
  const x = DOORCASE.half;
  const arch = { x, width: 1.72, sill: FLOOR, springing: DOORCASE.springing, rise: 0.36, panes: [1, 1], isOpen: true } as const;
  addLowArchWall(kit, frame, { bottom: FLOOR, top: DOORCASE.top, depth: DOORCASE.out, wall: WHITE, trim: WHITE, arches: [arch] });
  addGablePeak(kit, frame, { base: DOORCASE.top, peak: 13.18, wall: WHITE, coping: WHITE });
  const back = -DOORCASE.out;
  const inside = (material: FacadeMaterial, [aside, width]: readonly [number, number], [bottom, top, thick]: readonly [number, number, number]): void =>
    addBox(kit, frame, material, { x: x + aside, bottom: FLOOR + bottom, top: FLOOR + top, width, back, front: back + thick });
  inside(WHITE, [0, 1.8], [0, 2.5, 0.06]);
  inside("curtainGlass", [0, 1.8], [2.5, 3, 0.05]);
  for (const aside of [-0.45, 0, 0.45]) inside(WHITE, [aside, 0.04], [2.5, 3, 0.09]);
  inside("goldPanel", [0, 0.92], [0.04, 2.2, 0.12]);
  inside("curtainGlass", [0, 0.56], [1.4, 1.98, 0.14]);
  for (const [bottom, top] of [[0.2, 0.72], [0.8, 1.02], [1.1, 1.3]] as const) for (const aside of [-0.2, 0.2]) inside("goldPanel", [aside, 0.3], [bottom, top, 0.15]);
  inside("darkRoof", [0.36, 0.05], [0.8, 1.15, 0.18]);
  for (const aside of [-0.68, 0.68]) inside("curtainGlass", [aside, 0.24], [0.85, 2.25, 0.08]);
}

const STEPS = { count: 6, rise: 0.19, tread: 0.33, width: 1.95 } as const;

function addFrontSteps(kit: Kit): void {
  const front = frameOf(PORCH, "south");
  const x = DOOR_X - PORCH.x[0];
  for (let step = 1; step <= STEPS.count; step++) addBox(kit, front, STONE, { x, bottom: FOOT, top: FLOOR - step * STEPS.rise, width: STEPS.width, back: 0, front: step * STEPS.tread });
  for (const side of [-1, 1]) {
    const rail = x + side * (STEPS.width / 2 - 0.05);
    for (const [step, out] of [[0, 0.1], [STEPS.count, STEPS.count * STEPS.tread]] as const) addBox(kit, front, "darkRoof", { x: rail, bottom: FLOOR - step * STEPS.rise - 0.2, top: FLOOR - step * STEPS.rise + 0.9, width: 0.05, back: out - 0.025, front: out + 0.025 });
    const railAt = (step: number, out: number) => ({ x: PORCH.x[0] + rail, y: FLOOR - step * STEPS.rise + 0.86, z: PORCH.z[1] + out });
    addSlopedBar((geometry, placement) => kit.add("darkRoof", geometry, placement), { from: railAt(0, 0.1), to: railAt(STEPS.count, STEPS.count * STEPS.tread), bottom: 0, top: 0.06, thickness: 0.06 });
    addBox(kit, front, WHITE, { x: x + side * 2.3, bottom: FLOOR, top: FLOOR + 0.42, width: 0.95, back: -1.5, front: -1.05 });
  }
}

const HEDGE = { from: 5.4, spacing: 1.05, z: -760.6, height: 2.5 } as const;
const HEDGE_LENGTHS = [{ side: -1, count: 11 }, { side: 1, count: 18 }] as const;
const shrub = (x: number, z: number, height: number) => ({ x, z, height, crownRadius: height * 0.48, species: "shrub" as const });
export const presidentsResidencePlants = [
  ...HEDGE_LENGTHS.flatMap(({ side, count }) => Array.from({ length: count }, (_, index) => shrub(DOOR_X + side * (HEDGE.from + index * HEDGE.spacing), HEDGE.z, HEDGE.height))),
  ...[-1, 1].flatMap((side) => [2, 2.9, 3.8].map((aside) => shrub(DOOR_X + side * aside, -763.3, 1.15))),
];
