import type { BufferGeometry } from "three";
import { addBand, addDownlights, addGlassRibbon, addPlane, addRoundColumns, addWall, smoothOutline } from "../../../src/architecture/curvedBands";
import type { Outline } from "../../../src/architecture/curvedBands";
import { addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const HANCHER_ID = 338537652;

const outlineOf = (points: Ring): PlanPoint[] => points.map(([x, z]) => ({ x, z }));
const closedCurve = (points: Ring): PlanPoint[] => smoothOutline(outlineOf(points), { closed: true });
const openCurve = (points: Ring): PlanPoint[] => smoothOutline(outlineOf(points), { closed: false });

const FOOT = -13.5;
const FLOOR = -9.95;
const LEVELS = {
  lower: { bottom: -4.1, top: -1.6 }, roof: { bottom: 2.5, top: 5 }, upper: { bottom: 8.3, top: 10.6 }, hall: { bottom: 11.4, north: 22.4, south: 14 },
  rehearsal: { bottom: -6.1, top: 2 }, wing: { bottom: -6.5 }, northEast: 0.5, roofBox: { bottom: -5.5, top: 7 },
} as const;
const HALL_AXIS = { x: -0.444, z: 0.896, north: -891.5, south: -818.9 } as const;
const BAY = { lobby: 1.5, ribbon: 1.6, rehearsal: 2.1 } as const;
const LIGHT_SPACING = 2.7;

const ROOF = closedCurve([
  [-55.3, -1043.3], [-71.85, -1002.2], [-81.75, -986.55], [-93.1, -974.6], [-102.95, -966.6], [-115.3, -959.8], [-126.1, -955.2], [-136.7, -951.2], [-146.3, -949.6], [-157.8, -948.4], [-171.5, -948.15],
  [-166.4, -962.6], [-160.5, -972], [-147.8, -985.7], [-139.5, -1000], [-133.5, -1012], [-130, -1025], [-127.5, -1040], [-127.1, -1045.1], [-126.6, -1063], [-126.1, -1086], [-115.4, -1085.8], [-115.6, -1068.5], [-79, -1052],
]);
const LOWER = closedCurve([
  [-58.3, -1043], [-63.8, -1028.3], [-73.8, -1006.9], [-81.6, -993.5], [-91, -981.8], [-104, -971.5], [-119, -962.9], [-134.5, -957.6], [-148.8, -954.9], [-164.3, -955.6],
  [-160.5, -972], [-150.8, -983.9], [-140.4, -999.3], [-135, -1012.4], [-134, -1021.5], [-134.3, -1026.4], [-136.3, -1029.7], [-139.4, -1030.6], [-143.7, -1030.3], [-148.8, -1029.3], [-149.5, -1034], [-135, -1046.5], [-127, -1045.1], [-79, -1052],
]);
const UPPER = closedCurve([
  [-122.5, -1054.6], [-68, -1030.8], [-75.2, -1011.1], [-86.5, -996.5], [-98.9, -984.4], [-113.3, -974.7], [-127, -968.8], [-141.7, -965.5], [-145.2, -984], [-134.9, -995.6], [-128.7, -1009.1], [-124.6, -1028.5],
]);
const HALL = closedCurve([
  [-119.4, -1052.3], [-69.6, -1031.2], [-76.4, -1012.2], [-86.5, -998.6], [-98.5, -988.2], [-110.4, -980.6], [-122.5, -974.7], [-134.2, -995], [-127.7, -1009.1], [-123.2, -1026.5], [-120.5, -1040.1],
]);
const LOBBY_GLASS = openCurve([
  [-77.1, -1004.5], [-82.8, -996.2], [-89.7, -988.4], [-97.7, -981.5], [-106.7, -974.6], [-116.5, -968.9], [-126.1, -964.8], [-137.9, -960.5],
  [-148.8, -975.1], [-147.7, -985.9], [-139.7, -999.3], [-134.6, -1012.4],
]);
const DRIVE_GLASS = openCurve([[-134.6, -1012.4], [-133.7, -1021.5], [-133.9, -1026.4], [-136, -1030.1], [-139.4, -1031.1], [-143.7, -1030.8], [-148.6, -1029.9]]);
const SECOND_GLASS = openCurve([
  [-60.6, -1041], [-66, -1027], [-76, -1006.8], [-83.8, -994], [-93, -983.4], [-105, -974.3], [-118, -967.2], [-131, -963], [-148, -961.5],
  [-152, -976], [-144.4, -989.5], [-137.4, -1001], [-132, -1013], [-128.8, -1025], [-127.7, -1036],
]);
const THIRD_GLASS = openCurve([
  [-70.2, -1029.8], [-77, -1011.8], [-88, -997.5], [-100, -986], [-114, -976.6], [-127, -971.4], [-139.6, -969.2], [-142.4, -983.4], [-133.2, -995], [-127.2, -1009], [-123.3, -1028.5], [-121.6, -1051],
]);
const AUDITORIUM = outlineOf([[-119, -1044], [-64.5, -1040], [-73, -1020], [-81.6, -1004.3], [-98, -992.5], [-107.7, -988.9], [-121.8, -993.3], [-127, -1004.6], [-124, -1025]]);
const REHEARSAL = outlineOf([[-159.3, -1057.7], [-137.9, -1062.1], [-135.3, -1054.4], [-132.75, -1043.9], [-148.8, -1029.3], [-149.1, -1031.85], [-152.8, -1031], [-153.5, -1037.75], [-154.45, -1044.2], [-156.3, -1050.9]]);
const NORTH_EAST = outlineOf([[-70.8, -1074.9], [-47.4, -1063.3], [-56, -1043.7], [-79, -1052], [-79.2, -1057.9]]);
const WING = outlineOf([[-126.1, -1086], [-115.4, -1085.8], [-115.6, -1068.5], [-126.6, -1063]]);
const WING_FOOT = outlineOf([[-125, -1079], [-116.6, -1079], [-116.6, -1067], [-125.4, -1062]]);
const ROOF_BOX = outlineOf([[-109.8, -1072], [-96.8, -1072], [-96.8, -1055.2], [-109.8, -1055.2]]);
const LOBBY = [...LOBBY_GLASS, ...DRIVE_GLASS.slice(1)];

export const HANCHER_COLUMNS = outlineOf([[-156.6, -962.1], [-145.8, -962.2], [-152, -977.5], [-135.3, -963.9], [-125, -967], [-115.3, -971.4], [-106.1, -977.1]]);
export const HANCHER_LAYERS: readonly Readonly<{ glass: Outline; above: Outline }>[] = [
  { glass: LOBBY, above: LOWER }, { glass: SECOND_GLASS, above: ROOF }, { glass: THIRD_GLASS, above: UPPER },
];

const COLUMN_RADIUS = 0.55;
const squareAround = ({ x, z }: PlanPoint): Ring => [[x - 0.6, z - 0.6], [x + 0.6, z - 0.6], [x + 0.6, z + 0.6], [x - 0.6, z + 0.6]];
const ringOfOutline = (outline: Outline): Ring => outline.map(({ x, z }) => [x, z] as const);
const GROUND = [...LOBBY, ...outlineOf([[-135, -1046.5], [-127, -1045.1], [-125.4, -1062], [-115.6, -1068.5], [-79, -1052], [-57.2, -1044]])];
export const hancherWalls: readonly Ring[] = [...[GROUND, REHEARSAL, NORTH_EAST, WING_FOOT].map(ringOfOutline), ...HANCHER_COLUMNS.map(squareAround)];

export function buildHancher(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addPlane(kit, { outline: GROUND, height: FLOOR, material: "concrete", facing: "up" });
  addWall(kit, { path: AUDITORIUM, closed: true, bottom: FLOOR, top: LEVELS.upper.bottom, material: "litInterior" });
  addFloors(kit);
  addHall(kit);
  addNorthSide(kit);
  addRehearsalRoom(kit);
  addEntrance(kit);
  return kit.build();
}

function addFloors(kit: Kit): void {
  const { lower, roof, upper } = LEVELS;
  addWall(kit, { path: LOBBY, closed: false, bottom: FOOT, top: FLOOR, material: "concrete" });
  addGlassRibbon(kit, { path: LOBBY, bottom: FLOOR, top: lower.bottom, bay: BAY.lobby });
  addBand(kit, { outline: LOWER, ...lower });
  addGlassRibbon(kit, { path: SECOND_GLASS, bottom: lower.top, top: roof.bottom, bay: BAY.ribbon });
  addBand(kit, { outline: ROOF, ...roof });
  addGlassRibbon(kit, { path: THIRD_GLASS, bottom: roof.top, top: upper.bottom, bay: BAY.ribbon });
  addBand(kit, { outline: UPPER, ...upper });
  addDownlights(kit, lower.bottom, { outline: LOWER, without: AUDITORIUM, spacing: LIGHT_SPACING });
  addDownlights(kit, roof.bottom, { outline: ROOF, without: AUDITORIUM, spacing: LIGHT_SPACING });
  addRoundColumns(kit, { spots: HANCHER_COLUMNS, radius: COLUMN_RADIUS, bottom: FOOT, top: lower.bottom, material: "panel" });
}

function hallTopAt({ x, z }: PlanPoint): number {
  const { north, south } = HALL_AXIS;
  const along = (x * HALL_AXIS.x + z * HALL_AXIS.z - north) / (south - north);
  return LEVELS.hall.north + (LEVELS.hall.south - LEVELS.hall.north) * along;
}

function addHall(kit: Kit): void {
  const middle = HALL.reduce(({ x, z }, spot) => ({ x: x + spot.x / HALL.length, z: z + spot.z / HALL.length }), { x: 0, z: 0 });
  const recess = HALL.map(({ x, z }) => ({ x: x + (middle.x - x) * 0.05, z: z + (middle.z - z) * 0.05 }));
  addWall(kit, { path: recess, closed: true, bottom: LEVELS.upper.top, top: LEVELS.hall.bottom, material: "bronze" });
  addBand(kit, { outline: HALL, bottom: LEVELS.hall.bottom, top: hallTopAt });
}

function addNorthSide(kit: Kit): void {
  const { lower, roof, wing, northEast, roofBox } = LEVELS;
  addWall(kit, { path: outlineOf([[-57.2, -1044], [-77.1, -1004.5]]), closed: false, bottom: FOOT, top: lower.bottom, material: "panel" });
  addWall(kit, { path: outlineOf([[-115.6, -1068.5], [-79, -1052], [-56, -1043.7]]), closed: false, bottom: FOOT, top: roof.bottom, material: "shingleSteel" });
  addWall(kit, { path: outlineOf([[-127, -1045.1], [-126.6, -1063]]), closed: false, bottom: FOOT, top: roof.bottom, material: "shingleSteel" });
  addWall(kit, { path: WING_FOOT, closed: true, bottom: FOOT, top: wing.bottom, material: "panel" });
  addBand(kit, { outline: WING, bottom: wing.bottom, top: roof.bottom });
  addBand(kit, { outline: NORTH_EAST, bottom: FOOT, top: northEast });
  addBand(kit, { outline: ROOF_BOX, ...roofBox });
  const end = facadeFrame({ x: -126.1, z: -1086 }, { x: -115.4, z: -1085.8 });
  addCurtain(kit, end, { left: 0.3, right: end.width - 0.3, bottom: -3, top: 1.4, columns: 3, rows: 1 });
  const dock = facadeFrame({ x: -115.6, z: -1068.5 }, { x: -79, z: -1052 });
  for (const left of [4, 9.5, 15]) addCurtain(kit, dock, { left, right: left + 3.6, bottom: -11, top: -6.8, columns: 1, rows: 8, glass: "cabinet" });
}

function addRehearsalRoom(kit: Kit): void {
  const { bottom, top } = LEVELS.rehearsal;
  const [west, east] = [{ x: -159.3, z: -1057.7 }, { x: -137.9, z: -1062.1 }];
  addBand(kit, { outline: REHEARSAL, bottom, top });
  addWall(kit, { path: [...REHEARSAL.slice(1), west], closed: false, bottom: FOOT, top: bottom, material: "shingleSteel" });
  addGlassRibbon(kit, { path: [west, east], bottom: FLOOR - 0.3, top: bottom, bay: BAY.rehearsal });
  addWall(kit, { path: [{ x: -156.5, z: -1050.5 }, { x: -135.6, z: -1054.8 }], closed: false, bottom: FOOT, top: bottom, material: "litInterior" });
}

function addEntrance(kit: Kit): void {
  const front = facadeFrame({ x: -137.9, z: -960.5 }, { x: -148.8, z: -975.1 });
  for (const share of [0.3, 0.5, 0.7]) addGlassDoors(kit, front, { x: front.width * share, floor: FLOOR });
}
