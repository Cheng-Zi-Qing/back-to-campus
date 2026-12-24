import { Shape, ShapeGeometry } from "three";
import type { BufferGeometry } from "three";
import { addBox, addCurtain, addGlassDoors, addPanedWindow, centersOf, DEEP, ringOf, WINDOW_REVEAL } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, WallLook } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { boxBetween, facadeFrame, placedIn, quadsGeometry, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint } from "../../../src/architecture/parts";
import { addRecessedEntrance, doorBarrier, recessOutline } from "../../../src/architecture/recessedEntrance";
import type { RecessedEntrance } from "../../../src/architecture/recessedEntrance";
import { addStairTower, addStreetFurniture, addStreetWall, STREET_WALLS, streetObstacles } from "./capitolStreet";
import { addOfficeFront, OFFICE_FRONT } from "./capitolOfficeFront";
import type { GroundHeight } from "../../../src/world/buildings/massing";
import type { Ring } from "../../../src/world/rings";

export const CAPITOL_CENTER_ID = 102650568;
const TOP = 8.04;
const COPING = 0.14;
const HEIGHTS = { doorHead: 1.5, panelTop: 3.2, glassTop: 6.2, top: TOP, upperDepth: 4.1, doorDepth: 8.6, wall: "brick" } as const;

const CAPITOL_STREET: RecessedEntrance = {
  ...HEIGHTS, doorHead: 1.3, panelTop: 2.7, glassTop: 5.2, floor: -2.72, doorPairs: 3,
  front: { start: { x: 10, z: 265.4 }, end: { x: 10, z: 253.1 } },
  sideWall: [[0, 0], [4.6, 4.1], [4.6, 8.6]],
};
const CLINTON_STREET: RecessedEntrance = {
  ...HEIGHTS, floor: -2.9, doorPairs: 3,
  front: { start: { x: 107.6, z: 249 }, end: { x: 107.3, z: 265.8 } },
  sideWall: [[0, 0], [8.3, 8.6]],
};

const point = ([x, z]: readonly [number, number]): PlanPoint => ({ x, z });
const NORTH_AND_EAST: readonly PlanPoint[] = ([
  [8.9, 143.9], [10.8, 143.9], [10.8, 142.5], [58.3, 142.7], [60.5, 144.7], [60.5, 149.2], [110.1, 149.7], [109.7, 180.4], [108.8, 180.4],
  [108.7, 190.4], [109.5, 190.4], [109.3, 209.4], [108.5, 209.4], [108.4, 219.9], [109.2, 219.9], [107.9, 239.1],
] as const).map(point);
const SOUTH: readonly PlanPoint[] = ([
  [110.3, 265.9], [110.3, 309], [38.6, 308.8], [38.5, 312.1], [12, 312], [12, 308.5], [11, 308.5], [11, 304.5], [9.4, 304.5],
] as const).map(point);
const WEST: readonly PlanPoint[] = ([[10, 250.6], [6.9, 250.6], [8, 208.7], [9.3, 208.7], [9.3, 200.7], [8.2, 200.7]] as const).map(point);

const roofOutline: readonly PlanPoint[] = [
  ...NORTH_AND_EAST, CLINTON_STREET.front.start, CLINTON_STREET.front.end, ...SOUTH, CAPITOL_STREET.front.start, CAPITOL_STREET.front.end, ...WEST,
];
const groundOutline: readonly PlanPoint[] = [...NORTH_AND_EAST, ...recessOutline(CLINTON_STREET), ...SOUTH, ...recessOutline(CAPITOL_STREET), ...WEST];

const CORNER_SHOP: Plot = { x: [107.6, 110.7], z: [239.4, 248.6] };

const asRing = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const capitolCenterWalls: readonly Ring[] = [...[groundOutline, doorBarrier(CAPITOL_STREET), doorBarrier(CLINTON_STREET)].map(asRing), ringOf(CORNER_SHOP), ...streetObstacles.map(ringOf)];

const OFFICE: WallLook = { stone: "brick", frame: "bronze", bay: 3.3, windowWidth: 2.2, panes: [3, 1], rows: [{ sill: 3, height: 2.1 }] };
const SHOPS: WallLook = { stone: "brick", frame: "bronze", bay: 5, windowWidth: 4.2, panes: [3, 1], rows: [{ sill: -2.3, height: 2.9 }] };
const LARGE_OFFICE: WallLook = { ...OFFICE, frame: "steel", bay: 7.2, windowWidth: 5.4, panes: [3, 1], rows: [{ sill: 3, height: 2.5 }] };
const LARGE_SHOPS: WallLook = { ...LARGE_OFFICE, rows: [{ sill: -2.2, height: 3.4 }] };
const CLINTON_SHOPS_END = 239;
const LARGE_WINDOWS_START = 265;
const LONG_WALL = 8;

export function buildCapitolCenter(groundAt: GroundHeight): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>(new Set(["brick"]));
  const recessFronts = new Set([CLINTON_STREET.front.start, CAPITOL_STREET.front.start]);
  roofOutline.forEach((start, index) => {
    const frame = facadeFrame(start, roofOutline[(index + 1) % roofOutline.length] ?? start);
    const streetWall = STREET_WALLS.find(({ start: { x, z } }) => x === start.x && z === start.z);
    if (streetWall !== undefined) addStreetWall(kit, frame, streetWall);
    else if (start.x === OFFICE_FRONT.start.x && start.z === OFFICE_FRONT.start.z) addOfficeFront(kit, frame);
    else if (!recessFronts.has(start)) addWall(kit, frame, looksOf(frame, start));
    addBox(kit, frame, "bronze", { x: frame.width / 2, bottom: TOP, top: TOP + COPING, width: frame.width + 0.1, back: -0.4, front: 0.07 });
    addBox(kit, frame, "brick", { x: frame.width / 2, bottom: TOP - 0.32, top: TOP - 0.08, width: frame.width, back: 0, front: 0.03 });
  });
  addRecessedEntrance(kit, CAPITOL_STREET);
  addRecessedEntrance(kit, CLINTON_STREET);
  addRecessFloor(kit, CAPITOL_STREET);
  addRecessFloor(kit, CLINTON_STREET);
  addCornerShop(kit);
  addNorthDoors(kit);
  addStairTower(kit);
  addRoofs(kit);
  addStreetFurniture(kit, groundAt);
  return kit.build();
}

function looksOf(frame: FacadeFrame, { z }: PlanPoint): readonly WallLook[] {
  const facingEast = frame.matrix.elements[8] ?? 0;
  if (facingEast < 0.9 || frame.width < LONG_WALL) return [];
  if (z < CLINTON_SHOPS_END) return [OFFICE, SHOPS];
  return z > LARGE_WINDOWS_START ? [LARGE_OFFICE, LARGE_SHOPS] : [];
}

function addWall(kit: Kit, frame: FacadeFrame, looks: readonly WallLook[]): void {
  const windows = looks.flatMap((look) => look.rows.flatMap(({ sill, height }) =>
    centersOf(frame.width, look.bay).map((x) => ({ look, opening: { x, bottom: sill, width: look.windowWidth, height } satisfies Opening }))));
  kit.add("brick", wallGeometry({ width: frame.width, bottom: DEEP, top: TOP, openings: windows.map(({ opening }) => opening), reveal: WINDOW_REVEAL }), frame.matrix);
  for (const { look, opening } of windows) addPanedWindow(kit, frame, { opening, look, hasBlind: false });
  if (looks.includes(SHOPS)) addShopTrim(kit, frame);
}

function addShopTrim(kit: Kit, frame: FacadeFrame): void {
  const { width } = frame;
  addBox(kit, frame, "bronze", { x: width / 2, bottom: 6.5, top: TOP, width: width - 1.2, back: 0, front: 0.12 });
  for (let x = 0.9; x < width - 0.8; x += 0.5) addBox(kit, frame, "bronze", { x, bottom: 6.5, top: TOP, width: 0.04, back: 0.12, front: 0.18 });
  for (const x of centersOf(width, SHOPS.bay)) addAwning(kit, frame, { x, width: SHOPS.windowWidth + 0.3, high: 1.5, low: 0.7 });
}

type Awning = Readonly<{ x: number; width: number; high: number; low: number }>;

function addAwning(kit: Kit, frame: FacadeFrame, { x, width, high, low }: Awning): void {
  const [left, right, reach] = [x - width / 2, x + width / 2, 1.1];
  kit.add("awning", quadsGeometry([
    [[left, low, reach], [right, low, reach], [right, high, 0.05], [left, high, 0.05]],
    [[left, low - 0.22, reach], [right, low - 0.22, reach], [right, low, reach], [left, low, reach]],
  ]), frame.matrix);
}

const FLOOR_EDGE = 0.25;

function addRecessFloor(kit: Kit, { front, doorDepth, floor }: RecessedEntrance): void {
  const frame = facadeFrame(front.start, front.end);
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: floor - 1.2, top: floor, width: frame.width, back: -doorDepth, front: FLOOR_EDGE });
}

function addCornerShop(kit: Kit): void {
  const { x: [west, east], z: [north, south] } = CORNER_SHOP;
  kit.add("brick", boxBetween([west, DEEP, north], [east, -2.3, south]));
  kit.add("bronze", boxBetween([west, 0.9, north], [east, 2.5, south]));
  kit.add("interior", boxBetween([west, -2.3, north + 0.6], [west + 0.4, 0.9, south - 0.6]));
  const corners = [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }] as const;
  for (const [start, end] of [[corners[0], corners[1]], [corners[1], corners[2]], [corners[2], corners[3]]] as const) {
    const frame = facadeFrame(start, end);
    addCurtain(kit, frame, { left: 0.1, right: frame.width - 0.1, bottom: -2.3, top: 0.9, columns: Math.round(frame.width / 1.6), rows: 1, glass: "clearGlass", frameMaterial: "bronze" });
    addAwning(kit, frame, { x: frame.width / 2, width: frame.width - 0.3, high: 1.35, low: 0.55 });
  }
}

function addNorthDoors(kit: Kit): void {
  const frame = facadeFrame({ x: 60.5, z: 149.2 }, { x: 110.1, z: 149.7 });
  const [left, right, floor] = [33.4, 40.4, -2.85];
  addCurtain(kit, frame, { left, right, bottom: floor, top: 1.2, columns: 4, rows: 2, frameMaterial: "bronze" });
  for (const x of [35.4, 38.4]) addGlassDoors(kit, frame, { x, floor, frameMaterial: "bronze" });
}

type RoofBlock = Plot & Readonly<{ top: number; material: FacadeMaterial }>;
const ROOF_BLOCKS: readonly RoofBlock[] = [
  { x: [6.95, 17], z: [238.6, 250.6], top: 9.8, material: "brick" },
  { x: [12, 38.5], z: [210.6, 239.6], top: 9.9, material: "precast" },
  { x: [29, 89], z: [250, 266.8], top: 9, material: "precast" },
  { x: [38.6, 79], z: [254.5, 261], top: 10.4, material: "curtainGlass" },
  { x: [71.5, 74.8], z: [182, 206.6], top: 9.4, material: "curtainGlass" },
  { x: [71.5, 74.8], z: [221, 246], top: 9.4, material: "curtainGlass" },
  { x: [65.5, 76], z: [167, 172], top: 9.4, material: "curtainGlass" },
  { x: [66, 84], z: [292, 308.9], top: 12.74, material: "brick" },
  ...([[28, 148], [21, 161], [28, 181], [28, 196], [63, 187], [82, 186], [62, 234], [82, 235], [92, 215]] as const).map(([x, z]): RoofBlock => ({ x: [x - 2.2, x + 2.2], z: [z - 1.8, z + 1.8], top: 10, material: "steel" })),
];

const COVERED_BLOCKS: ReadonlySet<FacadeMaterial> = new Set(["brick", "precast"]);
const MEMBRANE_INSET = 0.35;
const MEMBRANE = 0.03;

function addRoofs(kit: Kit): void {
  const shape = new Shape();
  roofOutline.forEach(({ x, z }, index) => (index === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.closePath();
  kit.add("darkRoof", new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, TOP - 0.02, 0));
  for (const { x, z, top, material } of ROOF_BLOCKS) {
    kit.add(material, boxBetween([x[0], TOP - 0.1, z[0]], [x[1], top, z[1]]));
    if (COVERED_BLOCKS.has(material)) kit.add("darkRoof", boxBetween([x[0] + MEMBRANE_INSET, top, z[0] + MEMBRANE_INSET], [x[1] - MEMBRANE_INSET, top + MEMBRANE, z[1] - MEMBRANE_INSET]));
  }
}

const signFrame = facadeFrame({ x: 107.9, z: 239.1 }, CLINTON_STREET.front.start);
const streetSignFrame = facadeFrame({ x: 9.4, z: 304.5 }, CAPITOL_STREET.front.start);
export const MALL_SIGNS = [placedIn(signFrame, signFrame.width * 0.42, 4.6, 0.08), placedIn(streetSignFrame, 2.6, 2.75, 0.08)] as const;
