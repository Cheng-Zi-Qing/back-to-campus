import type { BufferGeometry } from "three";
import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addGlazedWall, evenly, setBack } from "../../../src/architecture/glazedWall";
import type { GlazedOpening } from "../../../src/architecture/glazedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

export const PHARMACY_ID = 724469412;
const SAND = "sandPanel";
const SLATE = "slatePanel";
const DARK = "door";
const FOOT = 0;
const FLOOR = 5.75;
const REVEAL = 0.45;

const SCREEN_WALL = { x: [-781.2, -709.2], z: [197.2, 202.5] } as const satisfies Plot;
const SCREEN_TOP = 41.4;
const TOWER = { x: [-779.5, -714.2], z: [202.5, 219] } as const satisfies Plot;
const TOWER_TOP = 42.6;
const SOUTH_BLOCK = { x: [-781.3, -714.2], z: [209.5, 228.5] } as const satisfies Plot;
const SOUTH_TOP = 35;
const SOUTH_BOTTOM = 10;
const SOUTH_BASE: Plot = { x: [-779.6, -714.6], z: [210, 227.4] };
const LINK = { x: [-736.8, -720.4], z: [186, 197.2] } as const satisfies Plot;
const VESTIBULE = { x: [-742.6, -736.8], z: [188.6, 197.2] } as const satisfies Plot;
const DOCK: Plot = { x: [-714.2, -703], z: [205, 235.3] };
const DOCK_STAIR: Plot = { x: [-730.5, -720.3], z: [228.5, 235.7] };

const WING_TOP = 23.4;
const LINK_TOP = 21.7;
const WING: Readonly<Record<"glassSouth" | "west" | "north" | "east", PlanPoint>> = { glassSouth: { x: -747.1, z: 180.9 }, west: { x: -739.07, z: 163.92 }, north: { x: -713.38, z: 158.18 }, east: { x: -710.66, z: 182.27 } };
const WING_OUTLINE: readonly PlanPoint[] = [WING.west, WING.north, WING.east, { x: -720.4, z: 183.3 }, { x: -720.4, z: 188 }, { x: -736.8, z: 188 }, { x: -742.6, z: 184.7 }, { x: -742.5, z: 182.7 }, WING.glassSouth];
const PYLONS: readonly (readonly PlanPoint[])[] = [
  [{ x: -744.6, z: 184.8 }, { x: -742, z: 184.8 }, { x: -736.8, z: 187 }, { x: -736.8, z: 189.9 }, { x: -744.5, z: 186.2 }],
  [{ x: -715, z: 184.9 }, { x: -712.5, z: 184.9 }, { x: -714.3, z: 190.3 }, { x: -720.4, z: 190.1 }, { x: -720.4, z: 187.5 }],
];

export const pharmacyWalls: readonly Ring[] = [ringOf(SCREEN_WALL), ringOf({ x: TOWER.x, z: [TOWER.z[0], SOUTH_BASE.z[1]] }), ringOf(LINK), ringOf(VESTIBULE), ringOf(DOCK), ringOf(DOCK_STAIR), ...[WING_OUTLINE, ...PYLONS].map((outline) => outline.map(({ x, z }) => [x, z] as const))];

export const TALL_WINDOWS = { count: 8, start: 14.7, pitch: 6.6 } as const;
const TALL = { width: 3.2, bottom: 18, height: 17.1 } as const;
const CORNER = { reach: 5.6, bottom: 10.6, top: 37.8, out: 0.35 } as const;
const LOBBY = { from: 13.5, to: 44.2, top: 14.4 } as const;

export function buildPharmacy(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>(new Set([SAND, SLATE]));
  addScreenWall(kit);
  addTower(kit);
  addSouthBlock(kit);
  addWing(kit);
  addLink(kit);
  for (const [plot, top] of [[DOCK, 8.7], [DOCK_STAIR, 11.3]] as const) addParapetBlock(kit, { plot, foot: FOOT, top, drop: 0.3, wall: SLATE, coping: DARK });
  return kit.build();
}

function addScreenWall(kit: Kit): void {
  const north = frameOf(SCREEN_WALL, "north");
  const fromWest = (distance: number): number => north.width - distance;
  const tall = evenly(TALL_WINDOWS).map((distance): GlazedOpening => ({ opening: { x: fromWest(distance), ...TALL }, columns: 3, rows: 8 }));
  const lobby: GlazedOpening = { opening: { x: fromWest((LOBBY.from + LOBBY.to) / 2), bottom: FLOOR, width: LOBBY.to - LOBBY.from, height: LOBBY.top - FLOOR }, columns: 16, rows: 3 };
  addGlazedWall(kit, north, { foot: FOOT, top: SCREEN_TOP, wall: SAND, frameMaterial: DARK, depth: REVEAL, glazing: [...tall, lobby] });
  addPortal(kit, setBack(north, REVEAL - 0.2), fromWest(LOBBY.to - 2.4));
  addPlainWall(kit, frameOf(SCREEN_WALL, "west"), { bottom: FOOT, top: SCREEN_TOP, material: SAND });
  addPlainWall(kit, frameOf(SCREEN_WALL, "south"), { bottom: SOUTH_TOP, top: SCREEN_TOP, material: SAND });
  addPlainWall(kit, frameOf(SCREEN_WALL, "east"), { bottom: FOOT, top: SCREEN_TOP, material: SAND });
  addFlatTop(kit, { outline: cornersOf(SCREEN_WALL), top: SCREEN_TOP, drop: 2.4, wall: SAND, trim: SAND });
  addGlassCorner(kit);
}

function addGlassCorner(kit: Kit): void {
  const { reach, bottom, top, out } = CORNER;
  const { x: [west], z: [north, south] } = SCREEN_WALL;
  const bay: Plot = { x: [west - out, west + reach], z: [north - out, south] };
  for (const [side, columns] of [["north", 4], ["west", 3]] as const satisfies readonly (readonly [Side, number])[]) {
    const frame = frameOf(bay, side);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom, top, columns, rows: 14, frameMaterial: DARK });
  }
  for (const side of ["south", "east"] as const) addPlainWall(kit, frameOf(bay, side), { bottom, top, material: DARK });
  const roof: Plot = { x: [bay.x[0] - 0.9, bay.x[1] + 0.25], z: [bay.z[0] - 0.7, bay.z[1]] };
  addParapetBlock(kit, { plot: roof, foot: top, top: top + 0.45, drop: 0.05, wall: DARK, coping: DARK });
  addPlane(kit, { outline: cornersOf(roof), height: top, material: DARK, facing: "down" });
  addPlane(kit, { outline: cornersOf(bay), height: bottom, material: DARK, facing: "down" });
}

function addTower(kit: Kit): void {
  addParapetBlock(kit, { plot: TOWER, foot: FOOT, top: TOWER_TOP, drop: 0.4, wall: SLATE, coping: DARK });
  addCurtain(kit, frameOf({ x: TOWER.x, z: [TOWER.z[0], SOUTH_BLOCK.z[0]] }, "west"), { left: 0.3, right: 1.5, bottom: FLOOR, top: 34, columns: 1, rows: 12, frameMaterial: DARK });
}

export const WEST_STRIPS = [4.6, 9.1, 13.6] as const;
const STRIP = { width: 1.25, upper: { bottom: 17.8, height: 14.4 }, lower: { bottom: 11.4, height: 4.1 } } as const;

function addSouthBlock(kit: Kit): void {
  const strips = (distances: readonly number[]): readonly GlazedOpening[] => distances.flatMap((x) => [
    { opening: { x, width: STRIP.width, ...STRIP.upper }, columns: 1, rows: 10 },
    { opening: { x, width: STRIP.width, ...STRIP.lower }, columns: 1, rows: 3 },
  ]);
  const look = { foot: SOUTH_BOTTOM, top: SOUTH_TOP, wall: SAND, frameMaterial: DARK, depth: 0.3 } as const;
  addGlazedWall(kit, frameOf(SOUTH_BLOCK, "west"), { ...look, glazing: strips(WEST_STRIPS) });
  addGlazedWall(kit, frameOf(SOUTH_BLOCK, "south"), { ...look, glazing: evenly({ count: 9, start: 7.1, pitch: 6.6 }).map((x) => ({ opening: { x, bottom: 14, width: 2.4, height: 17.5 }, columns: 2, rows: 9 })) });
  for (const side of ["north", "east"] as const) addPlainWall(kit, frameOf(SOUTH_BLOCK, side), { bottom: SOUTH_BOTTOM, top: SOUTH_TOP, material: SAND });
  addPlane(kit, { outline: cornersOf(SOUTH_BLOCK), height: SOUTH_BOTTOM, material: DARK, facing: "down" });
  addFlatTop(kit, { outline: cornersOf(SOUTH_BLOCK), top: SOUTH_TOP, drop: 0.4, wall: SAND, trim: SAND });
  const slots = (width: number): readonly GlazedOpening[] => evenly({ count: Math.floor(width / 3.1), start: 2, pitch: 3.1 }).map((x) => ({ opening: { x, bottom: FLOOR + 1, width: 1.1, height: 2.4 }, columns: 1, rows: 1 }));
  for (const side of ["west", "south"] as const) {
    const frame = frameOf(SOUTH_BASE, side);
    addGlazedWall(kit, frame, { foot: FOOT, top: SOUTH_BOTTOM, wall: SLATE, frameMaterial: DARK, depth: 0.3, glazing: side === "west" ? slots(frame.width) : slots(frame.width).slice(0, 14) });
  }
}

const BALCONY = { along: 3.4, bottom: 16.4, height: 5.2 } as const;

function addWing(kit: Kit): void {
  WING_OUTLINE.forEach((from, index) => {
    const to = WING_OUTLINE[(index + 1) % WING_OUTLINE.length] ?? from;
    if (from === WING.west || from === WING.glassSouth) return;
    addPlainWall(kit, facadeFrame(from, to), { bottom: FOOT, top: WING_TOP, material: SLATE });
  });
  const north = facadeFrame(WING.west, WING.north);
  const fromWest = (distance: number): number => north.width - distance;
  const opening = (from: number, to: number, [bottom, height]: readonly [number, number]) => ({ x: fromWest((from + to) / 2), width: to - from, bottom, height });
  addGlazedWall(kit, north, { foot: FOOT, top: WING_TOP, wall: SLATE, frameMaterial: DARK, depth: 0.4, glazing: [
    { opening: opening(0.02, 1.7, [FLOOR, 15.4]), columns: 1, rows: 7 },
    { opening: opening(7.6, 19, [17.8, 3.4]), columns: 9, rows: 1 },
    { opening: opening(6, 15, [FLOOR, 3]), columns: 6, rows: 1 },
    { opening: opening(21, 24.6, [8.2, 1.4]), columns: 2, rows: 1 },
    { opening: { x: BALCONY.along / 2 + 0.3, width: BALCONY.along, bottom: BALCONY.bottom, height: BALCONY.height }, columns: 2, rows: 1 },
  ] });
  const west = facadeFrame(WING.glassSouth, WING.west);
  const glass = { left: 0.1, right: west.width - 0.5, bottom: FLOOR, top: FLOOR + 15.4 } as const;
  addGlazedWall(kit, west, { foot: FOOT, top: WING_TOP, wall: SLATE, frameMaterial: DARK, depth: 0.25, glazing: [{ opening: { x: (glass.left + glass.right) / 2, width: glass.right - glass.left, bottom: glass.bottom, height: glass.top - glass.bottom }, columns: 13, rows: 8 }] });
  addFlatTop(kit, { outline: WING_OUTLINE, top: WING_TOP, drop: 1.3, wall: SLATE, trim: DARK });
  for (const outline of PYLONS) {
    addWall(kit, { path: outline, closed: true, bottom: FOOT, top: WING_TOP - 0.2, material: SLATE });
    addPlane(kit, { outline, height: WING_TOP - 0.2, material: DARK, facing: "up" });
  }
}

function addLink(kit: Kit): void {
  for (const side of ["west", "east"] as const) {
    const frame = frameOf(LINK, side);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: FLOOR, top: LINK_TOP - 0.5, columns: 8, rows: 7, frameMaterial: DARK });
    addBox(kit, frame, DARK, { x: frame.width / 2, bottom: LINK_TOP - 0.5, top: LINK_TOP, width: frame.width, back: 0, front: 0.25 });
    addBox(kit, frame, DARK, { x: frame.width / 2, bottom: FOOT, top: FLOOR, width: frame.width, back: 0, front: 0.1 });
  }
  addPlane(kit, { outline: cornersOf(LINK), height: LINK_TOP, material: "roof", facing: "up" });
  addParapetBlock(kit, { plot: VESTIBULE, foot: FOOT, top: 10.2, drop: 0.1, wall: DARK, coping: DARK });
  const front = frameOf(VESTIBULE, "west");
  addCurtain(kit, front, { left: 0.3, right: front.width - 0.3, bottom: FLOOR, top: 9.9, columns: 6, rows: 2, frameMaterial: DARK });
  addPortal(kit, front, front.width / 2);
  addPortal(kit, frameOf(LINK, "east"), 4);
}

function addPortal(kit: Kit, frame: FacadeFrame, x: number): void {
  const [half, high, thick] = [2.1, 4.6, 0.3];
  for (const side of [-1, 1]) addBox(kit, frame, "paleMetal", { x: x + side * (half - thick / 2), bottom: FLOOR, top: FLOOR + high, width: thick, back: 0.1, front: 0.75 });
  addBox(kit, frame, "paleMetal", { x, bottom: FLOOR + high - thick, top: FLOOR + high, width: half * 2, back: 0.1, front: 0.75 });
  addGlassDoors(kit, frame, { x, floor: FLOOR });
}
