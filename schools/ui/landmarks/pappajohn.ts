import { BoxGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addBayWall, addCourses, baysAlong } from "../../../src/architecture/bayWall";
import type { Bay, BayWall, Course } from "../../../src/architecture/bayWall";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { boxBetween, facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addRidgeRoof } from "../../../src/architecture/romanesque";
import { addSlabCrown, plotAround } from "../../../src/architecture/slabCrown";
import { addTempleFront } from "../../../src/architecture/templeFront";
import { isInsideRing } from "../../../src/world/rings";
import type { Ring } from "../../../src/world/rings";
import type { Deck } from "../../../src/world/bridges";
import { addGarage, GARAGE_GATEWAY, garageWalls } from "./pappajohnGarage";
export { pappajohnPlants } from "./pappajohnGarage";
import { addSouthPorch, SOUTH_PORCH } from "./pappajohnPorch";
import { addTrellis } from "./pappajohnTrellis";

export { SOUTH_PORCH };
export const PAPPAJOHN_ID = 155058634;
export const STONE: FacadeMaterial = "castPanel";
const GREEN_FRAME: FacadeMaterial = "cabinet";
const FOOT = -3;
const STREET_BASE_TOP = 3.25;
const COURT_BASE_TOP = 4.3;
const PARAPET = 17.14;
const TERRACE = 16;
const SHOULDER = 17.9;
const TOWER_HALF = 3.75;

const spot = (x: number, z: number): PlanPoint => ({ x, z });
export const TOWER_CENTERS: readonly PlanPoint[] = [
  spot(23.4, -239.5), spot(56.8, -239.2), spot(76.45, -238.9), spot(109.9, -238.8), spot(109.35, -205), spot(109.3, -185.5), spot(109.05, -151.9),
  spot(75.5, -152.1), spot(75.6, -171.9), spot(89.9, -185.6), spot(90.1, -205.2), spot(76.1, -219.7), spot(56.7, -219.8), spot(42.75, -205.7), spot(23, -205.8),
];
const BODY: readonly Plot[] = [
  { x: [20.4, 112], z: [-241.1, -217.1] }, { x: [20.4, 45.1], z: [-241.1, -203] }, { x: [87.25, 112], z: [-240.9, -149.2] }, { x: [72.76, 112], z: [-174.6, -149.2] },
];
const ringOfPlot = (plot: Plot): Ring => cornersOf(plot).map(({ x, z }) => [x, z] as const);
export const pappajohnWalls: readonly Ring[] = [...[...BODY, ...TOWER_CENTERS.map((center) => plotAround(center, TOWER_HALF))].map(ringOfPlot), ...garageWalls];
const isInsideBody = (x: number, z: number): boolean => BODY.some((plot) => isInsideRing(ringOfPlot(plot), x, z));

export const pappajohnDecks: readonly Deck[] = [-1, 1].map((side) => ({
  points: [
    { x: SOUTH_PORCH.x + side * (SOUTH_PORCH.landing + SOUTH_PORCH.stairRun), y: SOUTH_PORCH.grade, z: SOUTH_PORCH.stairZ },
    { x: SOUTH_PORCH.x + side * SOUTH_PORCH.landing, y: SOUTH_PORCH.floor, z: SOUTH_PORCH.stairZ },
    { x: SOUTH_PORCH.x, y: SOUTH_PORCH.floor, z: SOUTH_PORCH.stairZ },
  ],
  width: SOUTH_PORCH.stairWide,
  kind: "path",
}));

type Run = Readonly<{ from: PlanPoint; to: PlanPoint; look: "bays" | "center"; isCourt?: boolean; hasGarage?: boolean; hasGrilles?: boolean; doorFloor?: number }>;
const RUNS: readonly Run[] = [
  { from: spot(26.9, -241.6), to: spot(53.2, -241.6), look: "bays" },
  { from: spot(60.4, -241.1), to: spot(72.6, -241.1), look: "center", doorFloor: 3.2 },
  { from: spot(80.3, -240.9), to: spot(106.1, -240.9), look: "bays" },
  { from: spot(112, -235.2), to: spot(112, -208.4), look: "bays", hasGrilles: true },
  { from: spot(112.2, -201.7), to: spot(112.2, -189.1), look: "center", hasGarage: true },
  { from: spot(112, -181.8), to: spot(112, -155.7), look: "bays", hasGrilles: true },
  { from: spot(105.3, -149.2), to: spot(79.4, -149.2), look: "bays" },
  { from: spot(72.76, -155.85), to: spot(72.76, -167.94), look: "bays" },
  { from: spot(79.4, -174.6), to: spot(87.2, -174.6), look: "bays", isCourt: true },
  { from: spot(87.1, -174.6), to: spot(87.1, -182), look: "bays", isCourt: true },
  { from: spot(87.25, -189.1), to: spot(87.25, -201.7), look: "center", isCourt: true, doorFloor: 4.1 },
  { from: spot(87.3, -208.6), to: spot(87.3, -217), look: "bays", isCourt: true },
  { from: spot(87.35, -216.7), to: spot(79.5, -216.7), look: "bays", isCourt: true },
  { from: spot(72.7, -217.1), to: spot(60, -217.1), look: "center", isCourt: true, doorFloor: 4.2 },
  { from: spot(53.4, -217.2), to: spot(45.1, -217.2), look: "bays", isCourt: true },
  { from: spot(45.1, -217.2), to: spot(45.1, -209.3), look: "bays", isCourt: true },
  { from: spot(39, -203), to: spot(26.75, -203), look: "bays" },
  { from: spot(20.4, -209.5), to: spot(20.4, -235.7), look: "bays" },
];
const WINDOW_HEAD = 10.95;
const UPPER_WINDOW = { sill: 12.68, height: 2.05 } as const;
const HIGH_COURSES: readonly Course[] = [{ bottom: 11.47, top: 12.15, out: 0.34 }, { bottom: 15.2, top: 15.55, out: 0.36 }, { bottom: 15.85, top: 16.35, out: 0.44 }, { bottom: 16.65, top: PARAPET, out: 0.58 }];
const BASE_OUT = 0.36;
const GROOVE = 0.05;
const TALL_COURSE = 0.61;
const LOW_COURSE = 0.35;
const COURT_COURSE = 0.86;
const streetCourses = Array.from({ length: 13 }, (_, index): Course => {
  const top = STREET_BASE_TOP - Math.ceil(index / 2) * TALL_COURSE - Math.floor(index / 2) * LOW_COURSE;
  return { bottom: top - (index % 2 === 0 ? TALL_COURSE : LOW_COURSE) + GROOVE, top, out: BASE_OUT };
});
const courtCourses = Array.from({ length: 8 }, (_, index): Course => ({ bottom: COURT_BASE_TOP - index * COURT_COURSE - 0.79, top: COURT_BASE_TOP - index * COURT_COURSE, out: BASE_OUT }));
const BAY_SIZES = { unit: 8.2, wide: 3.9, narrow: 1 } as const;
type WallStyle = Omit<BayWall, "bays"> & Readonly<{ baseCourses: readonly Course[] }>;
const styleOver = (baseTop: number, sill: number, baseCourses: readonly Course[]): WallStyle => ({
  foot: FOOT, top: PARAPET, rows: [{ sill, height: WINDOW_HEAD - sill }, UPPER_WINDOW], pilaster: { bottom: baseTop, top: 15.2, out: 0.28, width: 0.75 },
  courses: [...HIGH_COURSES, ...baseCourses], baseCourses, stone: STONE, frameMaterial: GREEN_FRAME,
});
const STREET_WALL = styleOver(STREET_BASE_TOP, 3.92, streetCourses);
const COURT_WALL = styleOver(COURT_BASE_TOP, 4.75, courtCourses);

type NarrowWindow = Readonly<{ aside: number; width: number }>;
const NARROW: NarrowWindow = { aside: 4.7, width: 1.8 };
const GARAGE_NARROW: NarrowWindow = { aside: 5.35, width: 0.92 };
const centerBays = (width: number, { aside, width: narrow }: NarrowWindow): readonly Bay[] =>
  [-1, 0, 1].map((side) => (side === 0 ? { x: width / 2, width: 6.4, kind: "wide" } : { x: width / 2 + side * aside, width: narrow, kind: "narrow" }));

export function buildPappajohn(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const run of RUNS) addRun(kit, run);
  for (const plot of BODY) addPlane(kit, { outline: cornersOf(plot), height: TERRACE, material: "roof", facing: "up" });
  for (const center of TOWER_CENTERS) addTower(kit, center);
  addAttic(kit);
  for (const lantern of LANTERNS) addLantern(kit, lantern);
  addGarage(kit, STONE);
  addSouthPorch(kit, STONE);
  for (const center of TRELLISES) addTrellis(kit, center, STONE);
  return kit.build();
}

function addRun(kit: Kit, { from, to, look, isCourt = false, hasGarage = false, hasGrilles = false, doorFloor }: Run): void {
  const frame = facadeFrame(from, to);
  const bays = look === "center" ? centerBays(frame.width, hasGarage ? GARAGE_NARROW : NARROW) : baysAlong(frame.width, BAY_SIZES);
  addBayWall(kit, frame, { ...(isCourt ? COURT_WALL : STREET_WALL), bays, ...(hasGarage && { gateways: [GARAGE_GATEWAY] }) });
  if (hasGrilles) for (const { x } of bays.filter(({ kind }) => kind === "wide")) addGrille(kit, frame, x);
  if (doorFloor !== undefined) addDoorway(kit, frame, doorFloor);
}

const GRILLE = { bottom: 0.82, top: 2.32, half: 0.66 } as const;
const GRILLE_SPOKES = 4;

function addGrille(kit: Kit, frame: FacadeFrame, x: number): void {
  const { bottom, top, half } = GRILLE;
  const middle = (bottom + top) / 2;
  addBox(kit, frame, "bronze", { x, bottom, top, width: 2 * half, back: 0.3, front: 0.38 });
  for (let level = bottom + 0.12; level < top; level += 0.14) addBox(kit, frame, GREEN_FRAME, { x, bottom: level, top: level + 0.05, width: 2 * half, back: 0.38, front: 0.4 });
  for (const side of [-1, 1]) {
    addBox(kit, frame, GREEN_FRAME, { x: x + side * half, bottom, top, width: 0.09, back: 0.38, front: 0.46 });
    addBox(kit, frame, GREEN_FRAME, { x, bottom: middle + side * (top - bottom) / 2 - 0.045, top: middle + side * (top - bottom) / 2 + 0.045, width: 2 * half, back: 0.38, front: 0.46 });
  }
  for (let spoke = 0; spoke < GRILLE_SPOKES; spoke++) {
    const angle = (spoke * Math.PI) / GRILLE_SPOKES;
    const reach = Math.min(half / Math.max(Math.abs(Math.cos(angle)), 1e-6), (top - middle) / Math.max(Math.abs(Math.sin(angle)), 1e-6));
    const placed = placedIn(frame, x, middle, 0.43).multiply(new Matrix4().makeRotationZ(angle));
    kit.add(GREEN_FRAME, new BoxGeometry(2 * reach, 0.05, 0.05), placed);
  }
}

function addDoorway(kit: Kit, frame: FacadeFrame, floor: number): void {
  const x = frame.width / 2;
  addBox(kit, frame, STONE, { x, bottom: FOOT, top: floor, width: 5.4, back: 0, front: 1.4 });
  addBox(kit, frame, "glass", { x, bottom: floor, top: floor + 2.9, width: 4.6, back: 0, front: 0.4 });
  for (const side of [-1, 1]) {
    addBox(kit, frame, STONE, { x: x + side * 2.5, bottom: floor, top: floor + 3, width: 0.5, back: 0, front: 0.7 });
    addGlassDoors(kit, { width: frame.width, matrix: placedIn(frame, 0, 0, 0.24) }, { x: x + side * 1.1, floor, frameMaterial: GREEN_FRAME, glass: "glass" });
  }
  addTempleFront(kit, frame, { x, width: 5.5, floor, capital: floor + 2.9, eaves: floor + 3.5, peak: floor + 4.7, back: 0, front: 0.8, columnsAt: [], radius: 0.3, stone: STONE, roof: "copper" });
}

const SIDES: readonly Side[] = ["north", "east", "south", "west"];
const OUTWARD: Readonly<Record<Side, readonly [number, number]>> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
const TOWER_BAY: Bay = { x: TOWER_HALF, width: 2.2, kind: "wide" };
const TOWER_COURSES: readonly Course[] = [{ bottom: 11.47, top: 12.15, out: 0.34 }, { bottom: 15.2, top: 15.5, out: 0.2 }, { bottom: 15.9, top: 16.5, out: 0.34 }, { bottom: 16.8, top: SHOULDER, out: 0.5 }];
const COURT_TOWERS: ReadonlySet<PlanPoint> = new Set(TOWER_CENTERS.slice(8, 14));
const GRILLED_TOWER = TOWER_CENTERS[6];

function addTower(kit: Kit, center: PlanPoint): void {
  const plot = plotAround(center, TOWER_HALF);
  const wall = COURT_TOWERS.has(center) ? COURT_WALL : STREET_WALL;
  for (const side of SIDES) {
    const frame = frameOf(plot, side);
    const [east, south] = OUTWARD[side];
    const isHidden = isInsideBody(center.x + east * (TOWER_HALF + 1.2), center.z + south * (TOWER_HALF + 1.2));
    if (isHidden) {
      addPlainWall(kit, frame, { bottom: FOOT, top: SHOULDER, material: STONE });
      addCourses(kit, frame, { stone: STONE, courses: TOWER_COURSES.slice(2, 4) });
      continue;
    }
    addBayWall(kit, frame, { ...wall, top: SHOULDER, bays: [TOWER_BAY], courses: [...TOWER_COURSES, ...wall.baseCourses] });
    for (const offset of [0.45, 1.75, 2 * TOWER_HALF - 1.75, 2 * TOWER_HALF - 0.45]) addBox(kit, frame, STONE, { x: offset, bottom: wall.pilaster.bottom, top: 16.8, width: 0.9, back: -0.02, front: offset < 1 || offset > 2 * TOWER_HALF - 1 ? 0.28 : 0.14 });
    if (center === GRILLED_TOWER) addGrille(kit, frame, TOWER_HALF);
  }
  addPlane(kit, { outline: cornersOf(plot), height: SHOULDER - 0.02, material: "roof", facing: "up" });
  addSlabCrown(kit, { center, base: SHOULDER, half: TOWER_HALF, stone: STONE, roof: "paleMetal" });
}

type Attic = Readonly<{ plot: Plot; ridge: readonly [PlanPoint, PlanPoint]; isAlongX: boolean }>;
const ATTIC = { eaves: 20.1, peak: 22.2 } as const;
const ATTICS: readonly Attic[] = [
  { plot: { x: [27, 38], z: [-236.5, -212] }, ridge: [spot(32.5, -230.5), spot(32.5, -217)], isAlongX: false },
  { plot: { x: [27, 104.5], z: [-236.5, -224.5] }, ridge: [spot(32.5, -230.5), spot(99, -230.5)], isAlongX: true },
  { plot: { x: [93.2, 104.5], z: [-236.5, -158] }, ridge: [spot(98.8, -230.5), spot(98.8, -163)], isAlongX: false },
  { plot: { x: [80, 104.5], z: [-168, -158] }, ridge: [spot(85, -163), spot(98.8, -163)], isAlongX: true },
];

function addAttic(kit: Kit): void {
  for (const { plot, ridge, isAlongX } of ATTICS) {
    for (const side of SIDES) addPlainWall(kit, frameOf(plot, side), { bottom: TERRACE, top: ATTIC.eaves, material: STONE });
    const { x: [west, east], z: [north, south] } = plot;
    const corners = isAlongX
      ? ([spot(west, south), spot(west, north), spot(east, north), spot(east, south)] as const)
      : ([spot(west, north), spot(east, north), spot(east, south), spot(west, south)] as const);
    addRidgeRoof(kit, { corners, ridge, eaves: ATTIC.eaves, peak: ATTIC.peak, material: "copper" });
  }
}

type Lantern = Readonly<{ center: PlanPoint; gables: readonly Side[]; reach: number }>;
const LANTERN = { half: 4.6, base: 24.2 } as const;
const GABLE = { wide: 10.6, floor: 17, capital: 19.1, eaves: 20.3, peak: 23.4 } as const;
const LANTERNS: readonly Lantern[] = [
  { center: spot(65.5, -230.5), gables: ["north", "south"], reach: 9.3 },
  { center: spot(96, -197), gables: ["east", "west"], reach: 8.4 },
];
const TRELLISES: readonly PlanPoint[] = [spot(55.5, -208.5), spot(75.8, -208.5), spot(74.5, -188.5)];

function addLantern(kit: Kit, { center, gables, reach }: Lantern): void {
  const { half, base } = LANTERN;
  kit.add(STONE, boxBetween([center.x - half, TERRACE, center.z - half], [center.x + half, base, center.z + half]));
  for (const side of SIDES) addCourses(kit, frameOf(plotAround(center, half), side), { stone: STONE, courses: [{ bottom: base - 0.9, top: base, out: 0.4 }] });
  addSlabCrown(kit, { center, base, half, stone: STONE, roof: "paleMetal" });
  for (const side of gables) {
    const frame = frameOf(plotAround(center, reach), side);
    addBox(kit, frame, "glass", { x: reach, bottom: TERRACE, top: GABLE.capital, width: GABLE.wide - 1.2, back: -reach, front: -1.4 });
    addTempleFront(kit, frame, { x: reach, width: GABLE.wide, floor: GABLE.floor, capital: GABLE.capital, eaves: GABLE.eaves, peak: GABLE.peak, back: -reach, front: 0, columnsAt: [-4.6, -1.6, 1.6, 4.6], radius: 0.34, stone: STONE, roof: "copper" });
  }
}
