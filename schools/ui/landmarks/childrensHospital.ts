import type { BufferGeometry } from "three";
import { addBand, addPlane, addRoundColumns, addWall, smoothOutline } from "../../../src/architecture/curvedBands";
import { addBox, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame, offsetPath } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";

export const CHILDRENS_HOSPITAL_ID = 340230679;

const SCAN_OUTLINE: Ring = [
  [-1048, 321.4], [-1052, 327.5], [-1056.1, 332.4], [-1060.3, 336.4], [-1064.6, 339.6], [-1068.6, 342.5], [-1072.6, 344.9], [-1076.9, 346.9], [-1081.3, 348.8], [-1086.2, 350.8], [-1091.7, 352.6], [-1098, 353.9],
  [-1105.2, 354.4], [-1113, 353.4], [-1120.1, 350.1], [-1125.4, 344.5], [-1127.9, 337.1], [-1127.1, 329.3], [-1123.9, 322.1], [-1119.8, 316.1], [-1115.6, 311.2], [-1111.4, 307.3], [-1107.3, 304.1], [-1103.4, 301.1],
  [-1099.5, 298.4], [-1095.3, 296.2], [-1090.8, 294.1], [-1085.9, 292.4], [-1080.4, 291.1], [-1074.2, 290.1], [-1066.8, 289.3], [-1058.8, 289.9], [-1051.5, 293], [-1046.1, 298.7], [-1043.8, 306.2], [-1044.8, 314.2],
];
const PODIUM: readonly PlanPoint[] = [{ x: -1060, z: 282 }, { x: -1051, z: 281 }, { x: -1040, z: 291 }, { x: -1039.5, z: 312.5 }, { x: -1044, z: 313 }, { x: -1044, z: 306 }, { x: -1046, z: 298 }, { x: -1052, z: 292 }, { x: -1059, z: 289.5 }];
const PODIUM_TOP = 16.1;
const NECK: readonly PlanPoint[] = [{ x: -1079, z: 274 }, { x: -1057, z: 274 }, { x: -1057, z: 291 }, { x: -1079, z: 292 }];

const METAL: FacadeMaterial = "paleMetal";
const GLASS: FacadeMaterial = "blueGlass";
const LOUVER: FacadeMaterial = "lightMetal";
const FOOT = 7.4;
const LOBBY = { top: 14.4, back: 1.4 } as const;
const CANOPY = { bottom: 14.4, top: 15.6, out: 2.2 } as const;
const CROWN = { bottom: 54.3, top: 56.67, out: 2 } as const;
const PENTHOUSE = { top: 57.95, back: 12 } as const;
const FLOORS = { bottom: CANOPY.top, top: CROWN.bottom } as const;
const GLASS_BACK = 0.25;
const SILL_OUT = 0.5;
const PIER = { wide: 1.5, apart: 9 } as const;
const SEGMENTS = { count: 12, windows: 4, strip: 2.2, pier: 1.2 } as const;
const STRIP = { proud: 0.08, bar: 0.1, barProud: 0.14, barsToFloor: 4, glass: "silverGlass" } as const satisfies Record<string, number | FacadeMaterial>;
const DROP_OFF = { x: -1071.5, z: 274.5, alongX: 14, alongZ: 7.5, sides: 40, columnRadius: 0.6 } as const;
const DROP_OFF_COLUMNS: readonly PlanPoint[] = [{ x: -1075.9, z: 272.5 }, { x: -1066.1, z: 274.7 }];
const MAIN_DOORS: PlanPoint = { x: -1068.9, z: 290.9 };
const LOBBY_FLOOR = 7.9;
const LOUVERED_SIDE = { x: -1124, z: 335, slope: -30 / 84 } as const;

type FloorKind = Readonly<{ spandrel: number; fill: "windows" | "ribbon" | "louvers" }>;
const FRAMED: FloorKind = { spandrel: 1.5, fill: "windows" };
const KIND_OF_FLOOR: readonly FloorKind[] = [FRAMED, { spandrel: 1.2, fill: "louvers" }, { spandrel: 1.2, fill: "ribbon" }, FRAMED, FRAMED, FRAMED, FRAMED, FRAMED, FRAMED, FRAMED];

const crown = smoothOutline(SCAN_OUTLINE.map(([x, z]) => ({ x, z })), { closed: true });
const tower = offsetPath(crown, true, -CROWN.out);
const lobby = offsetPath(tower, true, -LOBBY.back);
const canopy = offsetPath(tower, true, CANOPY.out);
const dropOff = Array.from({ length: DROP_OFF.sides }, (_, side): PlanPoint => {
  const turn = (side / DROP_OFF.sides) * 2 * Math.PI;
  return { x: DROP_OFF.x + DROP_OFF.alongX * Math.cos(turn), z: DROP_OFF.z + DROP_OFF.alongZ * Math.sin(turn) };
});

type Spot = Readonly<{ from: PlanPoint; to: PlanPoint; along: number }>;

function spotsAt(path: readonly PlanPoint[], distances: readonly number[]): readonly Spot[] {
  const edges = path.map((from, index) => ({ from, to: requirePresent(path[(index + 1) % path.length], "next corner") }));
  const lengths = edges.map(({ from, to }) => Math.hypot(to.x - from.x, to.z - from.z));
  const starts = lengths.map((_, index) => lengths.slice(0, index).reduce((sum, length) => sum + length, 0));
  return distances.map((distance): Spot => {
    const index = Math.max(0, starts.findLastIndex((start) => start <= distance));
    return { ...requirePresent(edges[index], "edge"), along: distance - requirePresent(starts[index], "edge start") };
  });
}

const lengthAround = (path: readonly PlanPoint[]): number =>
  path.reduce((sum, { x, z }, index) => sum + Math.hypot(requirePresent(path[(index + 1) % path.length], "next corner").x - x, requirePresent(path[(index + 1) % path.length], "next corner").z - z), 0);

const evenly = (around: number, count: number): number[] => Array.from({ length: count }, (_, index) => (index * around) / count);

const around = lengthAround(tower);
const period = around / SEGMENTS.count;
const windowStep = (period - SEGMENTS.strip - SEGMENTS.pier) / SEGMENTS.windows;
const stripSpots = spotsAt(tower, evenly(around, SEGMENTS.count));
const wallPierSpots = spotsAt(tower, evenly(around, SEGMENTS.count).flatMap((start) => Array.from({ length: SEGMENTS.windows + 1 }, (_, pier) => start + (SEGMENTS.strip + SEGMENTS.pier) / 2 + pier * windowStep)));
const glassLine = offsetPath(tower, true, -GLASS_BACK);
const facesSouthEast = ({ x, z }: PlanPoint): boolean => z > LOUVERED_SIDE.z + (x - LOUVERED_SIDE.x) * LOUVERED_SIDE.slope;
const firstLouvered = tower.findIndex((spot, index) => facesSouthEast(spot) && !facesSouthEast(requirePresent(tower.at(index - 1), "corner before")));
const louveredRun = offsetPath(tower, true, -GLASS_BACK / 2).map((_, index, line) => requirePresent(line[(firstLouvered + index) % line.length], "louvered corner")).filter((_, index) => facesSouthEast(requirePresent(tower[(firstLouvered + index) % tower.length], "tower corner")));
const pierSpots = spotsAt(tower, evenly(around, Math.round(around / PIER.apart)));

const outwardAt = ({ from, to, along }: Spot): Readonly<{ x: number; z: number; outX: number; outZ: number }> => {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  return { x: from.x + ((to.x - from.x) * along) / length, z: from.z + ((to.z - from.z) * along) / length, outX: (to.z - from.z) / length, outZ: -(to.x - from.x) / length };
};
const FRAMED_FROM = 3;
const floorHigh = (FLOORS.top - FLOORS.bottom) / KIND_OF_FLOOR.length;

export const CHILDRENS_HOSPITAL_PLAN = {
  tower, lobby, canopy, crown, piers: pierSpots.map(({ from }) => from), strips: stripSpots.map(outwardAt),
  framedFloors: { bottom: FLOORS.bottom + FRAMED_FROM * floorHigh, top: FLOORS.top, count: KIND_OF_FLOOR.length - FRAMED_FROM },
} as const;

const ringOfOutline = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
const squareAround = ({ x, z }: PlanPoint): Ring => [[x - DROP_OFF.columnRadius, z - DROP_OFF.columnRadius], [x + DROP_OFF.columnRadius, z - DROP_OFF.columnRadius], [x + DROP_OFF.columnRadius, z + DROP_OFF.columnRadius], [x - DROP_OFF.columnRadius, z + DROP_OFF.columnRadius]];

export const childrensHospitalWalls: readonly Ring[] = [ringOfOutline(lobby), ...DROP_OFF_COLUMNS.map(squareAround)];

type Upright = Readonly<{ material: FacadeMaterial; wide: number; bottom: number; top: number; back: number; front: number }>;

function addUprights(kit: Kit, spots: readonly Spot[], { material, ...box }: Upright): void {
  for (const { from, to, along } of spots) {
    const frame = facadeFrame(from, to);
    addBox(kit, frame, material, { x: frame.width - along, bottom: box.bottom, top: box.top, width: box.wide, back: box.back, front: box.front });
  }
}

function addLobby(kit: Kit): void {
  addWall(kit, { path: lobby, closed: true, bottom: FOOT, top: LOBBY.top, material: GLASS });
  addUprights(kit, pierSpots, { material: METAL, wide: PIER.wide, bottom: FOOT, top: LOBBY.top, back: -LOBBY.back - 0.1, front: 0.05 });
  addBand(kit, { outline: canopy, bottom: CANOPY.bottom, top: CANOPY.top, edge: METAL, underside: METAL });
}

function addFloor(kit: Kit, { spandrel, fill }: FloorKind, bottom: number): void {
  const [sill, top] = [bottom + spandrel, bottom + floorHigh];
  addWall(kit, { path: tower, closed: true, bottom, top: sill, material: METAL });
  addWall(kit, { path: glassLine, closed: true, bottom: sill, top, material: GLASS });
  if (fill === "louvers") addWall(kit, { path: louveredRun, closed: false, bottom: sill, top, material: LOUVER });
  if (fill === "windows") addUprights(kit, wallPierSpots, { material: METAL, wide: SEGMENTS.pier, bottom: sill, top, back: -GLASS_BACK - 0.05, front: 0 });
  else addBand(kit, { outline: offsetPath(tower, true, SILL_OUT), bottom, top: sill, edge: METAL, underside: METAL });
}

function addGlassStrips(kit: Kit): void {
  addUprights(kit, stripSpots, { material: STRIP.glass, wide: SEGMENTS.strip, bottom: FLOORS.bottom, top: FLOORS.top, back: -GLASS_BACK, front: STRIP.proud });
  const step = floorHigh / STRIP.barsToFloor;
  for (let bar = 0; bar < KIND_OF_FLOOR.length * STRIP.barsToFloor; bar++) {
    const bottom = FLOORS.bottom + bar * step;
    addUprights(kit, stripSpots, { material: METAL, wide: SEGMENTS.strip, bottom, top: bottom + STRIP.bar, back: -GLASS_BACK, front: STRIP.barProud });
  }
}

function addMainDoors(kit: Kit): void {
  const nearest = lobby.map((from, index) => ({ from, to: requirePresent(lobby[(index + 1) % lobby.length], "next corner") }))
    .reduce((best, edge) => (Math.hypot(edge.from.x - MAIN_DOORS.x, edge.from.z - MAIN_DOORS.z) < Math.hypot(best.from.x - MAIN_DOORS.x, best.from.z - MAIN_DOORS.z) ? edge : best));
  const frame = facadeFrame(nearest.from, nearest.to);
  addGlassDoors(kit, frame, { x: frame.width / 2, floor: LOBBY_FLOOR, frameMaterial: "fin" });
}

function addCrown(kit: Kit): void {
  const deck = offsetPath(tower, true, -PENTHOUSE.back);
  addWall(kit, { path: crown, closed: true, bottom: CROWN.bottom, top: CROWN.top, material: METAL });
  addPlane(kit, { outline: crown, height: CROWN.bottom, material: METAL, facing: "down" });
  addPlane(kit, { outline: crown, height: CROWN.top, material: "fin", facing: "up" });
  addWall(kit, { path: deck, closed: true, bottom: CROWN.top, top: PENTHOUSE.top, material: "fin" });
  addPlane(kit, { outline: deck, height: PENTHOUSE.top, material: "roof", facing: "up" });
}

function addDropOff(kit: Kit): void {
  for (const outline of [dropOff, NECK]) addBand(kit, { outline, bottom: CANOPY.bottom, top: CANOPY.top, edge: METAL, underside: METAL });
  addBand(kit, { outline: PODIUM, bottom: CANOPY.bottom, top: PODIUM_TOP, edge: METAL, underside: METAL });
  addRoundColumns(kit, { spots: DROP_OFF_COLUMNS, radius: DROP_OFF.columnRadius, bottom: FOOT, top: CANOPY.bottom, material: METAL });
}

export function buildChildrensHospital(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addLobby(kit);
  addMainDoors(kit);
  KIND_OF_FLOOR.forEach((kind, level) => addFloor(kit, kind, FLOORS.bottom + level * floorHigh));
  addGlassStrips(kit);
  addCrown(kit);
  addDropOff(kit);
  return kit.build();
}
