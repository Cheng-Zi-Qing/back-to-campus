import type { BufferGeometry } from "three";
import { addPier, addCrossGableRoof, addDiamondScreen, addGableWall, gableWallOf, hallCorners } from "../../../src/architecture/crossGableHall";
import type { CrossGableHall } from "../../../src/architecture/crossGableHall";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addStepRail } from "../../../src/architecture/stepRail";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { placedIn } from "../../../src/architecture/parts";
import { addSlopedButtress, buttressRing } from "../../../src/architecture/slopedButtress";
import type { SlopedButtress } from "../../../src/architecture/slopedButtress";
import type { Ring } from "../../../src/world/rings";

export const INDOOR_TRACK_ID = 117021876;

const HALL: CrossGableHall = {
  corner: { x: -1498.6, z: 128.3 }, along: { x: 0.3192, z: 0.9477 }, length: 111.5, width: 61.4, crossRidges: 3,
  heights: { valley: 14.41, gable: 22.9, ridge: 24.41 }, eaveOut: 0.6, prow: 3, fascia: "bronzePanel", foot: 2.5, sill: 12.3, brick: "brownBrick",
};
const LONG_SIDE: CrossGableHall = { ...HALL, sill: 13.05 };
const FLOOR = 10.15;
const ENTRANCE = { half: 6.5, pier: 2.4, doorHead: 13.1, screenBelowRoof: 0.7, columns: 18, rows: 15, signRise: 1.9 } as const;

const BAY = HALL.length / HALL.crossRidges;
const LONG_WALLS = { near: gableWallOf(LONG_SIDE, "near").frame, far: gableWallOf(LONG_SIDE, "far").frame } as const;
const BUTTRESS = { foot: HALL.foot, top: 13.7, half: 0.8, run: 0.45, shoulder: 0.6 } as const;
const buttressesOf = (side: "near" | "far"): readonly SlopedButtress[] =>
  Array.from({ length: HALL.crossRidges + 1 }, (_, index) => ({
    ...BUTTRESS, x: index * BAY, tip: side === "far" ? 3.2 : 2.2,
    block: side === "far" && index > 0 && index < HALL.crossRidges ? { top: 9.1, half: 2.5, out: 5.8, spread: 0.9 } : null,
  }));
const SERVICE = { left: 2 * BAY + 5, right: 2 * BAY + 23.2, floor: 3.72, bottom: 7.2, top: 8.2, out: 1.7 } as const;
const SHUTTER = { x: 15.4, floor: 7.72, high: 3, width: 3 } as const;
const WEST_ENTRANCE = { left: 4.4, right: 12.4, floor: 8.05, head: 10.45, band: 10.9, doors: [9.6, 11.4] } as const;
const STAIR = { x: 2 * BAY + 3.75, half: 0.75, landing: 7.2, from: 1.6, tread: 0.32, steps: 20 } as const;

export const indoorTrackWalls: readonly Ring[] = [
  hallCorners(HALL).map(({ x, z }) => [x, z] as const),
  ...(["near", "far"] as const).flatMap((side) => buttressesOf(side).map((buttress) => buttressRing(LONG_WALLS[side], buttress))),
];

const FRONT = gableWallOf(HALL, "end");
const MIDDLE = FRONT.frame.width / 2;
export const INDOOR_TRACK_SIGN = placedIn(FRONT.frame, MIDDLE - ENTRANCE.half - ENTRANCE.pier / 2, FLOOR + ENTRANCE.signRise, 0.56);

export function buildIndoorTrack(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addCrossGableRoof(kit, HALL);
  for (const side of ["near", "far"] as const) {
    addGableWall(kit, LONG_SIDE, { side, pierHalf: null, mullions: "fins" });
    for (const buttress of buttressesOf(side)) addSlopedButtress(kit, LONG_WALLS[side], buttress);
  }
  addGableWall(kit, LONG_SIDE, { side: "start", pierHalf: null, mullions: "fins" });
  addFront(kit);
  addWestEntrance(kit);
  addServiceDoors(kit);
  addServiceStair(kit);
  return kit.build();
}

function addWestEntrance(kit: Kit): void {
  const { left, right, floor, head, band, doors } = WEST_ENTRANCE;
  const face = 0.25;
  const wall = { ...LONG_WALLS.near, matrix: placedIn(LONG_WALLS.near, 0, 0, face) };
  addBox(kit, wall, "bronze", { x: (left + right) / 2, bottom: floor - 0.3, top: band, width: right - left, back: -0.05, front: 0.01 });
  addBox(kit, wall, "bronze", { x: (left + right) / 2, bottom: head, top: band, width: right - left + 0.2, back: 0, front: 0.35 });
  addCurtain(kit, wall, { left, right: 8.6, bottom: floor, top: head, columns: 3, rows: 1, frameMaterial: "bronze" });
  for (const x of doors) addGlassDoors(kit, wall, { x, floor });
}

function addServiceDoors(kit: Kit): void {
  const frame = LONG_WALLS.far;
  const { left, right, floor, bottom, top, out } = SERVICE;
  const face = 0.3;
  addBox(kit, frame, "paleMetal", { x: (left + right) / 2, bottom, top, width: right - left, back: 0.1, front: out });
  addBox(kit, frame, "precast", { x: (left + right) / 2, bottom: HALL.foot, top: bottom, width: right - left, back: 0, front: face });
  const wall: typeof frame = { ...frame, matrix: placedIn(frame, 0, 0, face) };
  addGlassDoors(kit, wall, { x: left + 7.8, floor });
  addBox(kit, wall, "door", { x: left + 11.5, bottom: floor, top: floor + 2.2, width: 1.1, back: 0, front: 0.05 });
  addBox(kit, wall, "paleDoor", { x: left + 13.9, bottom: floor, top: floor + 2.8, width: 2.7, back: 0, front: 0.06 });
  addBox(kit, frame, "paleDoor", { x: SHUTTER.x, bottom: SHUTTER.floor, top: SHUTTER.floor + SHUTTER.high, width: SHUTTER.width, back: 0, front: 0.28 });
}

function addServiceStair(kit: Kit): void {
  const frame = LONG_WALLS.far;
  const { x, half, landing, from, tread, steps } = STAIR;
  addBox(kit, frame, "concrete", { x, bottom: HALL.foot, top: landing, width: 2 * half, back: 0, front: from });
  addBox(kit, frame, "door", { x, bottom: landing, top: landing + 2.1, width: 1, back: 0.2, front: 0.3 });
  const rise = (landing - SERVICE.floor) / steps;
  for (let step = 1; step < steps; step++) addBox(kit, frame, "concrete", { x, bottom: HALL.foot, top: landing - step * rise, width: 2 * half, back: from + (step - 1) * tread, front: from + step * tread });
  for (const side of [-1, 1]) addStepRail(kit, frame, { x: x + side * (half - 0.08), floor: landing, run: [from, from + steps * tread], drop: landing - SERVICE.floor, high: 1, material: "steel" });
}

function addFront(kit: Kit): void {
  const { half, pier, doorHead, screenBelowRoof, columns, rows } = ENTRANCE;
  const [left, right] = [MIDDLE - half, MIDDLE + half];
  addGableWall(kit, HALL, { side: "end", pierHalf: null });
  for (const inner of [left - pier, right]) addPier(kit, FRONT, { left: inner, right: inner + pier, bottom: HALL.foot, material: HALL.brick });
  addDiamondScreen(kit, FRONT.frame, { left, right, bottom: doorHead + 0.35, top: FRONT.topAt(left) - screenBelowRoof, columns, rows, back: 0.62 });
  addBox(kit, FRONT.frame, "bronze", { x: MIDDLE, bottom: doorHead, top: doorHead + 0.35, width: 2 * half, back: 0.2, front: 1.1 });
  addBox(kit, FRONT.frame, "bronze", { x: MIDDLE, bottom: FLOOR, top: doorHead, width: 2 * half, back: 0.2, front: 0.24 });
  addCurtain(kit, { ...FRONT.frame, matrix: placedIn(FRONT.frame, 0, 0, 0.22) }, { left, right, bottom: FLOOR, top: doorHead, columns: 10, rows: 2, frameMaterial: "bronze" });
  for (const x of [-4.6, -2, 2, 4.6]) addGlassDoors(kit, { ...FRONT.frame, matrix: placedIn(FRONT.frame, 0, 0, 0.22) }, { x: MIDDLE + x, floor: FLOOR });
}
