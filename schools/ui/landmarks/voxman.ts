import type { BufferGeometry } from "three";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addFinWall } from "../../../src/architecture/finWindow";
import type { FinWindow } from "../../../src/architecture/finWindow";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addFlatTop, addWindowedWall, gridOf } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addAtrium } from "./voxmanAtrium";
import { addConcertHall } from "./voxmanConcertHall";
import { BULGE, CONCERT_HALL, FOOT, PANEL_ROW, SKIN, STUDIOS } from "./voxmanPlan";

export const VOXMAN_ID = 10032651;
const WHITE = "paleMetal";
const BASE_TOP = BULGE.bottom - 0.2;
const ROWS = { fifth: { sill: 17.65, height: 2.9, zoneTop: 23.4, zoneBottom: 17.65 }, fourth: { sill: 13.3, height: 2.9, zoneTop: 12 * PANEL_ROW - 0.05, zoneBottom: 11.95 } } as const;
const BIG = { sill: 4, height: 5.2, zoneTop: 11.7, zoneBottom: 4 } as const;
const BESIDE = 0.6;

export const FIFTH_FLOOR_WINDOWS = [3.9, 8.65, 13.6, 18.5, 23.2, 47.8, 53.3, 58.4, 63.4, 68.4, 73.6] as const;
export const FOURTH_FLOOR_WINDOWS = [3.9, 8.8, 13.6, 18.5, 21.6, 24.7, 27.8, 32.7, 38.5, 44.3, 50, 55.5, 61, 66.5, 72.5] as const;
const NARROW_SLOTS = [27.9, 29.7, 31.6, 33.5, 35.5, 37.4, 39.3, 41.1] as const;

const WEST_WING = { x: [65.6, 80], z: [431.5, 475.6] } as const satisfies Plot;
const REAR = { x: [CONCERT_HALL.plot.x[0], 94], z: [CONCERT_HALL.plot.z[1], 431.5] } as const satisfies Plot;
const COURT = { x: [80, 94], z: [445, 475.5] } as const satisfies Plot;
const COURT_STEP: Plot = { x: [80, 94], z: [445, 457] };
const LANTERN: Plot = { x: [78, 97], z: [423, 445] };
const LANTERN_ROOF: Plot = { x: [77.2, 97.8], z: [422.5, 449] };
const PENTHOUSES: readonly Readonly<{ plot: Plot; top: number }>[] = [{ plot: { x: [65.8, 73], z: [429, 438] }, top: 27.6 }, { plot: { x: [57, 63], z: [420, 427] }, top: 28 }];

export const voxmanWalls: readonly Ring[] = [CONCERT_HALL.plot, REAR, WEST_WING, COURT, STUDIOS.plot].map(ringOf);

type Row = Readonly<{ sill: number; height: number; zoneTop: number; zoneBottom: number }>;
const finWindow = (x: number, width: number, { sill, height, zoneTop, zoneBottom }: Row): FinWindow =>
  ({ opening: { x, bottom: sill, width, height }, zone: { left: x - width / 2 - (width > 1 ? BESIDE : 0), right: x + width / 2, top: zoneTop, bottom: zoneBottom } });

export function buildVoxman(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addStudios(kit);
  addAtrium(kit);
  addConcertHall(kit);
  addParapetBlock(kit, { plot: REAR, foot: FOOT, top: 24.7, drop: 0.4, wall: SKIN, coping: "steel" });
  addLoadingDock(kit);
  addWestWing(kit);
  addCourtyard(kit);
  for (const { plot, top } of PENTHOUSES) addParapetBlock(kit, { plot, foot: 22, top, drop: 0.3, wall: WHITE, coping: "steel" });
  return kit.build();
}

const skin = (kit: Kit, frame: FacadeFrame, [foot, top]: readonly [number, number], windows: readonly FinWindow[]): void => addFinWall(kit, frame, { foot, top, pitch: PANEL_ROW, wall: SKIN, fin: WHITE, windows });

function addStudios(kit: Kit): void {
  const { plot, bottom, top } = STUDIOS;
  const east = frameOf(plot, "east");
  const fromNorth = (distance: number): number => east.width - distance;
  skin(kit, east, [bottom, top], [
    ...FIFTH_FLOOR_WINDOWS.map((distance) => finWindow(fromNorth(distance), 1.85, ROWS.fifth)),
    ...NARROW_SLOTS.map((distance) => finWindow(fromNorth(distance), 0.42, ROWS.fifth)),
    ...FOURTH_FLOOR_WINDOWS.map((distance) => finWindow(fromNorth(distance), 1.85, ROWS.fourth)),
  ]);
  const north = frameOf(plot, "north");
  skin(kit, north, [bottom, top], [ROWS.fifth, ROWS.fourth].flatMap((row) => [finWindow(5.4, 1.4, row), finWindow(8.6, 2.1, row), finWindow(13.9, 1.45, row)]));
  skin(kit, frameOf(plot, "south"), [BASE_TOP, top], [...[ROWS.fifth, ROWS.fourth].flatMap((row) => [4, 8, 12.2].map((x) => finWindow(x, 2, row))), finWindow(11.6, 2.8, BIG)]);
  const lower = frameOf({ x: plot.x, z: [BULGE.back.z, plot.z[1]] }, "east");
  skin(kit, lower, [BASE_TOP, bottom], [finWindow(3.2, 2.4, BIG), finWindow(15.5, 2, BIG)]);
  addWindowedWall(kit, frameOf(plot, "south"), { foot: FOOT, top: BASE_TOP, wall: "precast", trim: "precast", frameMaterial: "steel", windows: [4, 8, 12].map((x) => ({ opening: { x, bottom: -1, width: 1.3, height: 1.8 }, panes: [1, 1] })) });
  addWindowedWall(kit, frameOf(plot, "west"), { foot: 9, top, wall: WHITE, trim: WHITE, frameMaterial: "steel", windows: [] });
  addFlatTop(kit, { outline: cornersOf(plot), top, drop: 0.35, wall: SKIN, trim: "steel" });
  addPlane(kit, { outline: cornersOf({ x: plot.x, z: [plot.z[0], BULGE.back.z] }), height: bottom, material: WHITE, facing: "down" });
  for (const side of ["north", "east"] satisfies readonly Side[]) {
    const frame = frameOf(plot, side);
    addBox(kit, frame, "steel", { x: frame.width / 2, bottom: bottom - 0.12, top: bottom + 0.05, width: frame.width, back: -0.1, front: 0.05 });
  }
}

const DOCK = { x: 59, floor: -4.9, width: 3.6, high: 3.6, slat: 0.45 } as const;

function addLoadingDock(kit: Kit): void {
  const { floor, width, high, slat } = DOCK;
  const frame = frameOf(REAR, "south");
  const x = DOCK.x - REAR.x[0];
  addBox(kit, frame, "door", { x, bottom: floor, top: floor + high, width, back: 0, front: 0.08 });
  for (let level = floor + slat; level < floor + high; level += slat) addBox(kit, frame, "steel", { x, bottom: level - 0.02, top: level + 0.02, width, back: 0.08, front: 0.1 });
  for (const side of [-1, 1]) addBox(kit, frame, "steel", { x: x + side * (width / 2 + 0.08), bottom: floor, top: floor + high, width: 0.16, back: 0, front: 0.16 });
  addBox(kit, frame, "steel", { x, bottom: floor + high, top: floor + high + 0.2, width: width + 0.32, back: 0, front: 0.16 });
}

function addWestWing(kit: Kit): void {
  const { top } = STUDIOS;
  const west = frameOf(WEST_WING, "west");
  const south = frameOf(WEST_WING, "south");
  const along = Array.from({ length: 8 }, (_, index) => 4 + index * 5.1);
  const lowerRow: Row = { sill: 5.9, height: 2.6, zoneTop: 11.7, zoneBottom: 5.9 };
  skin(kit, west, [BASE_TOP, top], along.flatMap((x) => [ROWS.fifth, ROWS.fourth, lowerRow].map((row) => finWindow(x, 1.85, row))));
  skin(kit, south, [BASE_TOP, top], [4, 10.4].flatMap((x) => [ROWS.fifth, ROWS.fourth, lowerRow].map((row) => finWindow(x, 2, row))));
  for (const frame of [west, south]) addWindowedWall(kit, frame, { foot: FOOT, top: BASE_TOP, wall: "precast", trim: "precast", frameMaterial: "steel", windows: gridOf({ rows: [{ sill: -2, height: 1.8 }], bay: 5.1, width: 1.3, panes: [1, 1] }, frame.width) });
  addPlainWall(kit, frameOf(WEST_WING, "north"), { bottom: 20, top, material: WHITE });
  addFlatTop(kit, { outline: cornersOf(WEST_WING), top, drop: 0.35, wall: SKIN, trim: "steel" });
}

function addCourtyard(kit: Kit): void {
  const rows = [{ sill: 15.2, height: 2.4 }, { sill: 19.4, height: 2.4 }];
  for (const frame of [frameOf(WEST_WING, "east"), frameOf({ x: STUDIOS.plot.x, z: [431.5, STUDIOS.plot.z[1]] }, "west")]) {
    addWindowedWall(kit, frame, { foot: 9, top: STUDIOS.top, wall: WHITE, trim: WHITE, frameMaterial: "steel", windows: gridOf({ rows, bay: 3.6, width: 1.5, panes: [1, 2] }, frame.width) });
  }
  addParapetBlock(kit, { plot: COURT, foot: FOOT, top: 9.6, drop: 0.4, wall: SKIN, coping: "steel" });
  addParapetBlock(kit, { plot: COURT_STEP, foot: 9, top: 14.3, drop: 0.2, wall: WHITE, coping: "steel" });
  addParapetBlock(kit, { plot: LANTERN, foot: 9, top: 26.9, drop: 0.1, wall: WHITE, coping: "steel" });
  addCurtain(kit, frameOf({ x: COURT.x, z: LANTERN.z }, "south"), { left: 0, right: COURT.x[1] - COURT.x[0], bottom: 14.1, top: 26.7, columns: 5, rows: 8 });
  addParapetBlock(kit, { plot: LANTERN_ROOF, foot: 26.9, top: 27.6, drop: 0.05, wall: WHITE, coping: WHITE });
  addPlane(kit, { outline: cornersOf(LANTERN_ROOF), height: 26.9, material: WHITE, facing: "down" });
}
