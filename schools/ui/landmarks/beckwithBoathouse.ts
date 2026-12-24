import type { BufferGeometry } from "three";
import { addSlopedBar } from "../../../src/architecture/balustrade";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addWoodRailing } from "../../../src/architecture/georgian";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addGlassUnderRoof, addTiltedSlab } from "../../../src/architecture/tiltedRoof";
import { createTurnedSite } from "../../../src/architecture/turnedSite";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

export const BECKWITH_ID = 642845063;
const STONE = "sandPanel";
const RED = "redPanel";
const EDGE = "fin";
const WHITE_STEEL = "lightMetal";
const FOOT = -16.6;
const HALL_FLOOR = -15.55;
const ENTRANCE_FLOOR = -14.55;
const TERRACE = -10;
const ROOF_THICK = 0.4;
const WALL_TOP = -6.5;
const HALL_ROOF = -6.05;
const FOLD = 22;
const RISE = 0.054;

export const boathouseRoofAt = ({ x }: PlanPoint): number => HALL_ROOF + RISE * Math.max(0, x - FOLD);
const underRoof = (spot: PlanPoint): number => boathouseRoofAt(spot) - ROOF_THICK + 0.05;

const SITE = createTurnedSite({ center: { x: 125, z: -1760 }, turn: -0.3765 });
const HALL = { x: [-16, 9.16], z: [-9.71, 8.8] } as const satisfies Plot;
const CORE = { x: [9.16, 23.91], z: [-9.71, 8.8] } as const satisfies Plot;
const BAY = { x: [9.16, 23.91], z: [8.8, 11.76] } as const satisfies Plot;
const GARAGE = { x: [-16, 11.07], z: [-16.65, -9.71] } as const satisfies Plot;
const WING = { x: [23.91, 43.45], z: [-9.71, 7.35] } as const satisfies Plot;
const STAIR = { x: [41.5, 44.63], z: [-9.71, -5] } as const satisfies Plot;

export const beckwithWalls: readonly Ring[] = [HALL, CORE, BAY, GARAGE, WING, STAIR].map((plot) => SITE.ringAt(ringOf(plot)));

export function buildBeckwithBoathouse(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addHallFront(kit);
  addWestEnd(kit);
  addGarage(kit);
  addNorthSide(kit);
  addEntranceBay(kit);
  addWing(kit);
  addTerrace(kit);
  addRoofs(kit);
  addDock(kit);
  return SITE.place(kit.build());
}

const BAND = { bottom: -10.45, top: -9.2 } as const;
const BOAT_DOORS_SOUTH = [-13.15, -5.76, 0.88, 7.49] as const;
const BOAT_DOORS_NORTH = [-13.36, -6, 0.76, 7.35] as const;
const BOAT_DOOR = { width: 2.75, height: 3 } as const;
const HALL_GLASS_END = 21.4;
const LAMPS = [3.6, 11, 18] as const;

type Upper = Readonly<{ from: number; to: number }>;

function addRedBandWithGlass(kit: Kit, frame: FacadeFrame, { from, to }: Upper): void {
  addPlainWall(kit, frame, { bottom: BAND.bottom, top: BAND.top, material: RED });
  addPlainWall(kit, frame, { bottom: BAND.top, top: WALL_TOP + 0.1, material: RED });
  addCurtain(kit, frame, { left: from, right: to, bottom: BAND.top, top: WALL_TOP, columns: Math.round((to - from) / 1.12), rows: 1, frameMaterial: WHITE_STEEL });
  addBox(kit, frame, WHITE_STEEL, { x: (from + to) / 2, bottom: BAND.top - 0.12, top: BAND.top, width: to - from, back: 0, front: 0.2 });
}

function addBoatDoor(kit: Kit, frame: FacadeFrame, x: number): void {
  const [left, right] = [x - BOAT_DOOR.width / 2, x + BOAT_DOOR.width / 2];
  addCurtain(kit, frame, { left, right, bottom: HALL_FLOOR, top: HALL_FLOOR + BOAT_DOOR.height, columns: 2, rows: 6 });
}

function addHallFront(kit: Kit): void {
  const frame = frameOf(HALL, "south");
  addPlainWall(kit, frame, { bottom: FOOT, top: BAND.bottom, material: STONE });
  addRedBandWithGlass(kit, frame, { from: 0.15, to: HALL_GLASS_END });
  for (const u of BOAT_DOORS_SOUTH) addBoatDoor(kit, frame, u - HALL.x[0]);
  addBox(kit, frame, "panel", { x: 5.15, bottom: HALL_FLOOR, top: HALL_FLOOR + 2.2, width: 1, back: 0, front: 0.05 });
  for (const x of LAMPS) addBox(kit, frame, WHITE_STEEL, { x, bottom: -11.2, top: -10.9, width: 0.35, back: 0, front: 0.4 });
}

function addWestEnd(kit: Kit): void {
  const frame = frameOf(HALL, "west");
  addPlainWall(kit, frame, { bottom: FOOT, top: BAND.bottom, material: STONE });
  addRedBandWithGlass(kit, frame, { from: 0.4, to: frame.width - 0.15 });
}

function addGarage(kit: Kit): void {
  for (const side of ["north", "east", "west"] as const) {
    const frame = frameOf(GARAGE, side);
    addPlainWall(kit, frame, { bottom: FOOT, top: TERRACE - 0.3, material: STONE });
    addBox(kit, frame, EDGE, { x: frame.width / 2, bottom: TERRACE - 0.35, top: TERRACE, width: frame.width + 0.5, back: -0.3, front: 0.25 });
  }
  const north = frameOf(GARAGE, "north");
  for (const u of BOAT_DOORS_NORTH) addBoatDoor(kit, north, GARAGE.x[1] - u);
  addPlane(kit, { outline: cornersOf(GARAGE), height: TERRACE - 0.05, material: "roof", facing: "up" });
}

const STREET_DOOR = 13.8;

function addNorthSide(kit: Kit): void {
  const hall = frameOf({ x: HALL.x, z: HALL.z }, "north");
  addRedBandWithGlass(kit, hall, { from: 0.15, to: hall.width - 0.4 });
  const core = frameOf(CORE, "north");
  addPlainWall(kit, core, { bottom: FOOT, top: WALL_TOP + 0.1, material: STONE });
  const door = CORE.x[1] - STREET_DOOR;
  addCurtain(kit, core, { left: door - 2.4, right: door + 1.6, bottom: ENTRANCE_FLOOR + 2.5, top: WALL_TOP, columns: 4, rows: 4, frameMaterial: WHITE_STEEL });
  addGlassDoors(kit, core, { x: door - 0.4, floor: ENTRANCE_FLOOR, frameMaterial: WHITE_STEEL });
  addBox(kit, core, EDGE, { x: door - 0.4, bottom: ENTRANCE_FLOOR + 2.5, top: ENTRANCE_FLOOR + 2.75, width: 4.6, back: 0, front: 1.6 });
  const wing = frameOf({ x: [WING.x[0], STAIR.x[0]], z: WING.z }, "north");
  addPlainWall(kit, wing, { bottom: FOOT, top: -13.3, material: STONE });
  addPlainWall(kit, wing, { bottom: -13.3, top: BAND.top, material: RED });
}

const UPPER_BOX = { right: 12.04, bottom: -9.9 } as const;
const PORTAL = { left: 1.05, top: -10.9, setBack: 0.9 } as const;

function addEntranceBay(kit: Kit): void {
  const front = frameOf(BAY, "south");
  const west = frameOf(BAY, "west");
  for (const [frame, right, columns] of [[front, UPPER_BOX.right, 9], [west, west.width, 2]] as const) {
    addCurtain(kit, frame, { left: 0.05, right: right - 0.05, bottom: UPPER_BOX.bottom, top: WALL_TOP, columns, rows: 1, frameMaterial: WHITE_STEEL });
    addBox(kit, frame, "darkRoof", { x: right / 2, bottom: UPPER_BOX.bottom, top: WALL_TOP + 0.1, width: right, back: -0.1, front: 0 });
    addBox(kit, frame, WHITE_STEEL, { x: right / 2, bottom: UPPER_BOX.bottom + 1.1, top: UPPER_BOX.bottom + 1.18, width: right - 0.1, back: 0.05, front: 0.15 });
  }
  addBox(kit, front, EDGE, { x: UPPER_BOX.right / 2, bottom: PORTAL.top, top: UPPER_BOX.bottom, width: UPPER_BOX.right, back: -BAY.z[1] + BAY.z[0], front: 0.12 });
  const inner = frameOf({ x: [BAY.x[0], BAY.x[0] + UPPER_BOX.right], z: [BAY.z[0], BAY.z[1] - PORTAL.setBack] }, "south");
  addPlainWall(kit, inner, { bottom: FOOT, top: PORTAL.top, material: STONE });
  addCurtain(kit, inner, { left: PORTAL.left, right: inner.width - 0.05, bottom: ENTRANCE_FLOOR, top: PORTAL.top, columns: 9, rows: 2, frameMaterial: WHITE_STEEL });
  addGlassDoors(kit, inner, { x: 5.2, floor: ENTRANCE_FLOOR, frameMaterial: WHITE_STEEL });
  addBox(kit, inner, "wood", { x: 6.75, bottom: ENTRANCE_FLOOR + 0.05, top: ENTRANCE_FLOOR + 2.3, width: 0.55, back: 0.08, front: 0.17 });
  addPlainWall(kit, frameOf({ x: BAY.x, z: [BAY.z[0], BAY.z[1] - PORTAL.setBack] }, "west"), { bottom: FOOT, top: PORTAL.top, material: STONE });
  addBox(kit, front, "concrete", { x: UPPER_BOX.right / 2, bottom: FOOT, top: ENTRANCE_FLOOR, width: UPPER_BOX.right, back: BAY.z[0] - BAY.z[1], front: 1.2 });
  addBox(kit, front, STONE, { x: (UPPER_BOX.right + front.width) / 2, bottom: FOOT, top: WALL_TOP + 0.1, width: front.width - UPPER_BOX.right, back: WING.z[1] - BAY.z[1] - 6, front: 0 });
}

const CLERESTORY = { bottom: -14.5, top: -13.35 } as const;

function addWing(kit: Kit): void {
  const south = frameOf(WING, "south");
  addPlainWall(kit, south, { bottom: FOOT, top: CLERESTORY.top, material: STONE });
  addCurtain(kit, south, { left: 0.15, right: south.width - 0.3, bottom: CLERESTORY.bottom, top: CLERESTORY.top, columns: 15, rows: 1, frameMaterial: WHITE_STEEL });
  addPlainWall(kit, south, { bottom: CLERESTORY.top, top: TERRACE, material: RED });
  const east = frameOf({ x: WING.x, z: [STAIR.z[1], WING.z[1]] }, "east");
  addPlainWall(kit, east, { bottom: FOOT, top: CLERESTORY.top, material: STONE });
  addPlainWall(kit, east, { bottom: CLERESTORY.top, top: TERRACE, material: RED });
  for (const frame of [south, east]) addBox(kit, frame, EDGE, { x: frame.width / 2, bottom: TERRACE - 0.12, top: TERRACE + 0.05, width: frame.width, back: 0, front: 0.1 });
  const pane = 1.25;
  addGlassUnderRoof(kit, { path: [{ x: STAIR.x[0], z: STAIR.z[0] }, { x: STAIR.x[1], z: STAIR.z[0] }, { x: STAIR.x[1], z: STAIR.z[1] }, { x: WING.x[1] - 0.6, z: STAIR.z[1] }], bottom: ENTRANCE_FLOOR - 0.2, topAt: underRoof, pane, frameMaterial: WHITE_STEEL });
  addGlassUnderRoof(kit, { path: [{ x: WING.x[0], z: WING.z[0] }, { x: STAIR.x[0], z: WING.z[0] }], bottom: BAND.top, topAt: underRoof, pane, frameMaterial: WHITE_STEEL });
  addGlassUnderRoof(kit, { path: [{ x: WING.x[1] - 0.3, z: -4.5 }, { x: WING.x[0], z: 2.3 }], bottom: TERRACE, topAt: underRoof, pane, frameMaterial: WHITE_STEEL });
  for (const level of [-13.2, -11.6, -8.4]) addBox(kit, frameOf(STAIR, "east"), WHITE_STEEL, { x: 2.35, bottom: level, top: level + 0.08, width: 4.7, back: 0, front: 0.12 });
}

function addTerrace(kit: Kit): void {
  addPlane(kit, { outline: cornersOf(WING), height: TERRACE, material: "roof", facing: "up" });
  const south = frameOf(WING, "south");
  addWoodRailing(kit, south, { left: 0, right: south.width, floor: TERRACE, height: 1.05, material: WHITE_STEEL });
  const east = frameOf({ x: WING.x, z: [STAIR.z[1], WING.z[1]] }, "east");
  addWoodRailing(kit, east, { left: 0, right: east.width, floor: TERRACE, height: 1.05, material: WHITE_STEEL });
}

const HALL_ROOF_EDGE: readonly PlanPoint[] = [{ x: -17.3, z: -10.4 }, { x: FOLD, z: -10.4 }, { x: FOLD, z: 12.8 }, { x: 8.5, z: 12.8 }, { x: 8.5, z: 10 }, { x: -17.3, z: 10 }];
const WING_ROOF_EDGE: readonly PlanPoint[] = [{ x: FOLD, z: -10.4 }, { x: 45.7, z: -10.4 }, { x: 45.7, z: -3.3 }, { x: 25.4, z: 3.4 }, { x: 25.4, z: 12.8 }, { x: FOLD, z: 12.8 }];

function addRoofs(kit: Kit): void {
  for (const outline of [HALL_ROOF_EDGE, WING_ROOF_EDGE]) {
    addTiltedSlab(kit, { outline, heightAt: boathouseRoofAt, thick: ROOF_THICK, material: EDGE });
    addPlane(kit, { outline, height: (spot) => boathouseRoofAt(spot) + 0.03, material: "panel", facing: "up" });
  }
}

const DOCK = { x: [-38, 26], z: [42, 44.4] } as const satisfies Plot;
const DOCK_TOP = -17.2;
const RAMP = { x: -2.5, from: 23.5, to: 42.2, top: -15.95, wide: 2.4 } as const;

export const beckwithDecks: readonly Deck[] = [
  { points: [{ x: RAMP.x, y: RAMP.top, z: RAMP.from }, { x: RAMP.x, y: DOCK_TOP, z: RAMP.to }], width: RAMP.wide },
  { points: [{ x: DOCK.x[0], y: DOCK_TOP, z: 43.2 }, { x: DOCK.x[1], y: DOCK_TOP, z: 43.2 }], width: DOCK.z[1] - DOCK.z[0] },
].map(({ points, width }) => ({ width, kind: "path" as const, points: points.map(({ x, y, z }) => ({ ...SITE.spotAt({ x, z }), y })) }));

function addDock(kit: Kit): void {
  const edge = facadeFrame({ x: DOCK.x[1], z: DOCK.z[1] }, { x: DOCK.x[0], z: DOCK.z[1] });
  const sections = 16;
  const length = edge.width / sections;
  for (let index = 0; index < sections; index++) {
    const x = (index + 0.5) * length;
    addBox(kit, edge, WHITE_STEEL, { x, bottom: DOCK_TOP - 0.6, top: DOCK_TOP, width: length - 0.06, back: DOCK.z[0] - DOCK.z[1], front: 0 });
  }
  addSlopedBar((geometry, placement) => kit.add("concrete", geometry, placement), { from: { x: RAMP.x, y: RAMP.top, z: RAMP.from }, to: { x: RAMP.x, y: DOCK_TOP + 0.03, z: RAMP.to }, bottom: -0.35, top: 0, thickness: RAMP.wide });
}
