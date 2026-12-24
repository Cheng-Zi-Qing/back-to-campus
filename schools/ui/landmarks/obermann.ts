import type { BufferGeometry } from "three";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { setBack } from "../../../src/architecture/glazedWall";
import { addSurfaceWindow, addTimberedGable } from "../../../src/architecture/halfTimber";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall } from "../../../src/architecture/parapetBlock";
import type { Opening } from "../../../src/architecture/parts";
import { addDormer, addPitchedRoof } from "../../../src/architecture/pitchedRoof";
import { addGablePeak } from "../../../src/architecture/romanesque";
import { addWindowedWall, gridOf } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

export const OBERMANN_ID = 142330416;
const STONE = "rubbleStone";
const TIMBER = "darkTimber";
const PLASTER = "stucco";
const SHAKES = "woodShingle";
const FOOT = 5;
const DOORSTEP = 8.05;

const MAIN = { x: [187, 196.4], z: [-723.8, -712] } as const satisfies Plot;
const MAIN_EAVES = 10.95;
const MAIN_PEAK = 19.4;
const WEST = { x: [180.6, 187], z: [-720.9, -712] } as const satisfies Plot;
const WEST_EAVES = 12.2;
const WEST_PEAK = 18.6;
const JETTY = 10.9;
const PORCH = { x: [183.5, 187.3], z: [-724.1, -720.9] } as const satisfies Plot;
const PORCH_EAVES = 9.6;
const PORCH_PEAK = 13.5;
const REAR = { x: [190.2, 196.4], z: [-718, -711.9] } as const satisfies Plot;
const CHIMNEY: Plot = { x: [196.4, 197.3], z: [-718.8, -717] };
const DORMERS = [193.2, 189.6];
const EAVE_OVERHANG = 0.4;

export const obermannWalls: readonly Ring[] = [MAIN, WEST, PORCH, CHIMNEY].map(ringOf);

export function buildObermann(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addMain(kit);
  addWest(kit);
  addPorch(kit);
  addRear(kit);
  addParapetBlock(kit, { plot: CHIMNEY, foot: FOOT, top: 21.6, drop: 0.15, wall: "buffBrick", coping: "precast" });
  return kit.build();
}

const small = (x: number, width: number): WindowSpot => ({ opening: { x, bottom: DOORSTEP + 0.75, width, height: 1.5 }, panes: [3, 4] });
const rowOf = (width: number): readonly WindowSpot[] => gridOf({ rows: [{ sill: DOORSTEP + 0.75, height: 1.5 }], bay: 2.8, width: 1, panes: [3, 4] }, width);
const casing = { wall: STONE, trim: TIMBER, frameMaterial: "door" } as const;

function addMain(kit: Kit): void {
  const north = frameOf(MAIN, "north");
  addWindowedWall(kit, north, { ...casing, foot: FOOT, top: MAIN_EAVES, windows: [-1.12, 0, 1.12].map((aside) => small(5.1 + aside, 0.9)) });
  addWindowedWall(kit, frameOf(MAIN, "south"), { ...casing, foot: FOOT, top: MAIN_EAVES, windows: rowOf(9.4) });
  for (const side of ["east", "west"] as const) {
    const frame = frameOf(MAIN, side);
    addWindowedWall(kit, frame, { ...casing, foot: FOOT, top: MAIN_EAVES, windows: side === "east" ? [small(1.8, 1), small(9.6, 1)] : [] });
    const windows: readonly Opening[] = side === "east" ? [3.6, 8.2].map((x) => ({ x, bottom: 12.3, width: 0.95, height: 1.4 })) : [];
    addTimberedGable(kit, frame, { bottom: MAIN_EAVES, eaves: MAIN_EAVES, peak: MAIN_PEAK, spacing: 0.75, bands: [MAIN_EAVES], windows, plaster: PLASTER, timber: TIMBER });
  }
  addPitchedRoof(kit, { plot: MAIN, ridge: "x", eaves: MAIN_EAVES, peak: MAIN_PEAK, overhang: EAVE_OVERHANG, material: SHAKES });
  addBox(kit, north, TIMBER, { x: north.width / 2, bottom: MAIN_EAVES - 0.72, top: MAIN_EAVES - 0.56, width: north.width, back: 0, front: EAVE_OVERHANG + 0.08 });
  for (const x of DORMERS) addDormer(kit, { plot: { x: [x - 0.85, x + 0.85], z: [-722.9, -720] }, side: "north", foot: 12.1, top: 14.1, peak: 15.9, roof: SHAKES, front: TIMBER });
}

function addWest(kit: Kit): void {
  const north = frameOf(WEST, "north");
  addWindowedWall(kit, north, { ...casing, foot: FOOT, top: JETTY, windows: [small(4.5, 0.8), small(5.45, 0.8)] });
  const windows = [-1.05, 0, 1.05].map((aside): Opening => ({ x: north.width / 2 + aside, bottom: 12.35, width: 0.85, height: 1.35 }));
  addTimberedGable(kit, setBack(north, -0.15), { bottom: JETTY, eaves: WEST_EAVES, peak: WEST_PEAK, spacing: 0.58, bands: [JETTY, 12.02, 13.82], windows, plaster: PLASTER, timber: TIMBER });
  const west = frameOf(WEST, "west");
  addWindowedWall(kit, west, { ...casing, foot: FOOT, top: WEST_EAVES, windows: rowOf(west.width) });
  const south = frameOf(WEST, "south");
  addWindowedWall(kit, south, { ...casing, foot: FOOT, top: JETTY, windows: rowOf(south.width) });
  addTimberedGable(kit, south, { bottom: JETTY, eaves: WEST_EAVES, peak: WEST_PEAK, spacing: 0.75, bands: [JETTY], plaster: PLASTER, timber: TIMBER });
  addPitchedRoof(kit, { plot: { x: WEST.x, z: [WEST.z[0] - 0.3, WEST.z[1]] }, ridge: "z", eaves: WEST_EAVES, peak: WEST_PEAK, overhang: 0.25, material: SHAKES });
}

const DOOR = { x: 1.7, width: 1, high: 2.15 } as const;

function addPorch(kit: Kit): void {
  const north = frameOf(PORCH, "north");
  for (const side of ["north", "east", "west"] as const) addPlainWall(kit, frameOf(PORCH, side), { bottom: FOOT, top: PORCH_EAVES, material: STONE });
  addGablePeak(kit, north, { base: PORCH_EAVES, peak: PORCH_PEAK, wall: STONE, coping: TIMBER });
  addPitchedRoof(kit, { plot: PORCH, ridge: "z", eaves: PORCH_EAVES, peak: PORCH_PEAK, overhang: 0.35, material: SHAKES });
  addBox(kit, north, TIMBER, { x: DOOR.x, bottom: DOORSTEP - 0.1, top: DOORSTEP + DOOR.high + 0.14, width: DOOR.width + 0.28, back: 0, front: 0.07 });
  addSurfaceWindow(kit, setBack(north, -0.02), { x: DOOR.x, bottom: DOORSTEP + 0.35, width: DOOR.width - 0.26, height: DOOR.high - 0.5 }, TIMBER);
  addBox(kit, north, "precast", { x: DOOR.x, bottom: FOOT, top: DOORSTEP, width: DOOR.width + 0.8, back: 0, front: 0.9 });
}

function addRear(kit: Kit): void {
  const south = frameOf(REAR, "south");
  const [eaves, peak] = [12.9, 17.9];
  addPlainWall(kit, south, { bottom: MAIN_EAVES - 0.3, top: eaves, material: PLASTER });
  addTimberedGable(kit, south, { bottom: MAIN_EAVES, eaves, peak, spacing: 0.75, bands: [MAIN_EAVES], windows: [2.2, 4].map((x) => ({ x, bottom: 12.2, width: 0.95, height: 1.4 })), plaster: PLASTER, timber: TIMBER });
  for (const side of ["east", "west"] as const) addPlainWall(kit, frameOf(REAR, side), { bottom: MAIN_EAVES - 0.3, top: eaves, material: PLASTER });
  addPitchedRoof(kit, { plot: REAR, ridge: "z", eaves, peak, overhang: 0.25, material: SHAKES });
}
