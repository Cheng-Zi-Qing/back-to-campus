import { BoxGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { sweepGeometry } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addRidgeRoof } from "../../../src/architecture/romanesque";
import { addFlatTop, addWindowedBlock, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowGrid, WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addUnionEntrance, UNION_ENTRANCE_WALLS } from "./memorialUnionEntrance";
import { addUnionWalkway, unionWalkwayWalls } from "./memorialUnionWalkway";
import { addUnionTerrace, TERRACE_FLOOR, unionTerraceWalls } from "./memorialUnionTerrace";
import { addUnionHall, UNION_HALL } from "./memorialUnionHall";

export const MEMORIAL_UNION_ID = 98963423;
const BRICK = "redBrick";
const STONE = "smoothStone";
const FOOT = -21;

const OFFICES: Plot = { x: [-181, -142.65], z: [-174.7, -152] };
const BALLROOM: Plot = { x: [-199.5, -147], z: [-211, -168] };
const LOBBY: Plot = { x: [-164, -144.4], z: [-205, -174.7] };
const PENTHOUSE: Plot = { x: [-200, -173], z: [-169.5, -158.5] };
const HOTEL_SOUTH: Plot = { x: [-240.2, -191.6], z: [-170, -152.3] };
const SOUTH_TOWER: Plot = { x: [-191.6, -181], z: [-170, -151.2] };
const SOUTH_PORCH: Plot = { x: [-191.6, -180.8], z: [-151.2, -144.9] };
const HOTEL_STAIR: Plot = { x: [-213, -198], z: [-207, -195] };
const HOTEL_ROOFTOP: Plot = { x: [-231, -219], z: [-170, -162.5] };
const COURT: Plot = { x: [-222, -199.5], z: [-196, -170] };
const RIVER_WING: Plot = { x: [-245.5, -236], z: [-181.4, -168.5] };
const RIVER_DECK: Plot = { x: [-259.6, -245.5], z: [-180.2, -173.4] };
const LOUNGE: Plot = { x: [-203, -164], z: [-236, -213] };
const NORTH_PORCH: Plot = { x: [-190.3, -180.7], z: [-250.2, -245.1] };
const HOTEL_WEST: readonly PlanPoint[] = [{ x: -236.4, z: -181 }, { x: -217.9, z: -218.8 }, { x: -210.8, z: -218.6 }, { x: -205, z: -207 }, { x: -221, z: -170 }, { x: -236.4, z: -170 }];
const SUN_PORCH: readonly PlanPoint[] = [{ x: -211, z: -232.5 }, { x: -204.5, z: -245.4 }, { x: -160.3, z: -245.1 }, { x: -160.3, z: -211 }, { x: -210.8, z: -211 }];

const TOP = { offices: -0.4, ballroom: 1, lobby: 1.7, penthouse: 7.6, hotel: 2.8, southTower: 4.1, southPorch: -10, stair: 7.5, court: -7, riverWing: -7.1, riverDeck: -11.7, porch: -6.5, loungeEaves: -4, loungePeak: -1.2 } as const;
const OFFICE = { upper: { sill: -3.7, height: 2.1 }, lower: { sill: -6.8, height: 2 }, width: 3, strip: { sill: -10.8, head: -8.3, pitch: 2.05, width: 1.55 }, spotsEast: [2.6, 7, 15.4, 19.9], slit: { x: 11.3, width: 0.95, sill: -8.3, head: -1.6 } } as const;
const PLAIN: WindowGrid = { rows: [], bay: 4, width: 1, panes: [1, 1] };
const HOTEL_GRID: WindowGrid = { rows: [-0.3, -3.6, -6.9, -10.2, -13.4].map((sill) => ({ sill, height: 1.65 })), bay: 3.2, width: 1.35, panes: [2, 2] };
const ABOVE_TERRACE: WindowGrid = { ...HOTEL_GRID, rows: HOTEL_GRID.rows.filter(({ sill }) => sill > TERRACE_FLOOR) };
const PORCH_GRID: WindowGrid = { rows: [{ sill: -12, height: 3.4 }], bay: 3.5, width: 2.2, panes: [3, 4] };

const outlineRing = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const memorialUnionWalls: readonly Ring[] = [
  ...[OFFICES, BALLROOM, LOBBY, HOTEL_SOUTH, SOUTH_TOWER, SOUTH_PORCH, HOTEL_STAIR, COURT, RIVER_WING, RIVER_DECK, NORTH_PORCH, UNION_HALL].map(ringOf),
  outlineRing(HOTEL_WEST), outlineRing(SUN_PORCH), ...UNION_ENTRANCE_WALLS, ...unionWalkwayWalls, ...unionTerraceWalls,
];

export function buildMemorialUnion(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addOffices(kit);
  addHotel(kit);
  addLounge(kit);
  addPlainBlock(kit, BALLROOM, TOP.ballroom);
  addPlainBlock(kit, LOBBY, TOP.lobby, STONE);
  addPlainBlock(kit, PENTHOUSE, TOP.penthouse);
  addUnionHall(kit, FOOT);
  addUnionEntrance(kit, FOOT);
  addUnionWalkway(kit);
  addUnionTerrace(kit);
  return kit.build();
}

const addPlainBlock = (kit: Kit, plot: Plot, top: number, wall: FacadeMaterial = BRICK): void =>
  addWindowedBlock(kit, { outline: cornersOf(plot), foot: FOOT, top, drop: 0.5, wall, trim: STONE, grid: PLAIN });

function stripWindows(length: number): readonly WindowSpot[] {
  const { sill, head, pitch, width } = OFFICE.strip;
  const count = Math.floor((length - 1) / pitch);
  return Array.from({ length: count }, (_, index) => ({ opening: { x: length / 2 + (index - (count - 1) / 2) * pitch, bottom: sill, width, height: head - sill }, panes: [1, 2] as const }));
}

function addOffices(kit: Kit): void {
  const { upper, lower, width, strip, spotsEast, slit } = OFFICE;
  const southLength = OFFICES.x[1] - OFFICES.x[0];
  const spotsSouth = Array.from({ length: 6 }, (_, index) => southLength - 3.6 - index * 6.05);
  const sashes = (spots: readonly number[]): readonly WindowSpot[] => spots.flatMap((x) => [upper, lower].map(({ sill, height }) => ({ opening: { x, bottom: sill, width, height }, panes: [3, 2] as const })));
  const slits: readonly WindowSpot[] = [{ opening: { x: slit.x, bottom: slit.sill, width: slit.width, height: slit.head - slit.sill }, panes: [1, 6] }];
  for (const [side, windows] of [["south", sashes(spotsSouth)], ["east", [...sashes(spotsEast), ...slits]]] as const) {
    const frame = frameOf(OFFICES, side);
    addWindowedWall(kit, frame, { foot: FOOT, top: strip.sill - 0.15, wall: BRICK, trim: STONE, windows: [] });
    addWindowedWall(kit, frame, { foot: strip.sill - 0.15, top: strip.head + 0.15, wall: STONE, trim: STONE, windows: stripWindows(frame.width), frameMaterial: "lightMetal" });
    addWindowedWall(kit, frame, { foot: strip.head + 0.15, top: TOP.offices, wall: BRICK, trim: STONE, windows, frameMaterial: "lightMetal" });
  }
  addFlatTop(kit, { outline: cornersOf(OFFICES), top: TOP.offices, drop: 0.5, wall: BRICK, trim: STONE });
}

function addHotel(kit: Kit): void {
  const hotel = { foot: FOOT, top: TOP.hotel, drop: 0.5, wall: BRICK, trim: STONE, grid: HOTEL_GRID } as const;
  addWindowedBlock(kit, { ...hotel, outline: cornersOf(HOTEL_SOUTH), blankEdges: [0, 1] });
  addWindowedBlock(kit, { ...hotel, outline: HOTEL_WEST, grid: ABOVE_TERRACE, blankEdges: [4] });
  addPlainBlock(kit, HOTEL_STAIR, TOP.stair);
  addPlainBlock(kit, HOTEL_ROOFTOP, TOP.penthouse);
  addPlainBlock(kit, COURT, TOP.court);
  addWindowedBlock(kit, { ...hotel, outline: cornersOf(RIVER_WING), top: TOP.riverWing, grid: PORCH_GRID, blankEdges: [1] });
  addPlainBlock(kit, RIVER_DECK, TOP.riverDeck, "concrete");
  addSouthTower(kit);
}

function addSouthTower(kit: Kit): void {
  const frame = frameOf(SOUTH_TOWER, "south");
  const windows = [0, -3.4, -6.8].map((sill): WindowSpot => ({ opening: { x: frame.width * 0.34, bottom: sill, width: 2.4, height: 2.3 }, panes: [3, 2] }));
  addWindowedWall(kit, frame, { foot: FOOT, top: TOP.southTower, wall: STONE, trim: STONE, windows });
  for (const side of ["north", "east", "west"] as const) addWindowedWall(kit, frameOf(SOUTH_TOWER, side), { foot: FOOT, top: TOP.southTower, wall: STONE, trim: STONE, windows: [] });
  for (const level of [-0.75, -4.15]) addBox(kit, frame, "lightMetal", { x: frame.width * 0.34, bottom: level - 0.32, top: level + 0.32, width: 2.4, back: -0.05, front: 0.03 });
  addFlatTop(kit, { outline: cornersOf(SOUTH_TOWER), top: TOP.southTower, drop: 0.5, wall: STONE, trim: STONE });
  const porch: WindowGrid = { rows: [{ sill: -13.6, height: 2.7 }], bay: 2.4, width: 2.1, panes: [2, 1] };
  addWindowedBlock(kit, { outline: cornersOf(SOUTH_PORCH), foot: FOOT, top: TOP.southPorch, drop: 0.3, wall: STONE, trim: "lightMetal", grid: porch, blankEdges: [0] });
}

function addLounge(kit: Kit): void {
  addWindowedBlock(kit, { outline: SUN_PORCH, foot: FOOT, top: TOP.porch, drop: 0.7, wall: BRICK, trim: STONE, grid: PORCH_GRID, blankEdges: [2, 3] });
  kit.add(STONE, sweepGeometry({ path: SUN_PORCH, closed: true, profile: [{ out: 0, y: -8.3 }, { out: 0.12, y: -8.3 }, { out: 0.12, y: -7.9 }, { out: 0.4, y: -7.7 }, { out: 0.4, y: -7.5 }, { out: 0, y: -7.4 }] }));
  addWindowedBlock(kit, { outline: cornersOf(NORTH_PORCH), foot: FOOT, top: TOP.porch - 0.3, drop: 0.3, wall: STONE, trim: STONE, grid: { ...PORCH_GRID, bay: 3 }, blankEdges: [2] });
  addPlainBlock(kit, LOUNGE, TOP.loungeEaves);
  const { x: [west, east], z: [north, south] } = LOUNGE;
  const [middle, inset] = [(north + south) / 2, 6];
  const [northWest, northEast, southEast, southWest] = [{ x: west - 0.5, z: north - 0.5 }, { x: east, z: north - 0.5 }, { x: east, z: south + 0.5 }, { x: west - 0.5, z: south + 0.5 }];
  addRidgeRoof(kit, { corners: [southWest, northWest, northEast, southEast], ridge: [{ x: west + inset, z: middle }, { x: east, z: middle }], eaves: TOP.loungeEaves, peak: TOP.loungePeak, material: "copper" });
  for (const x of [-186.5, -175.5]) kit.add("glassBlock", new BoxGeometry(3.6, 0.25, 9), new Matrix4().makeTranslation(x, TOP.loungePeak + 0.02, middle));
}
