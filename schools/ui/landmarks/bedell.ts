import type { BufferGeometry } from "three";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addTimberedGable } from "../../../src/architecture/halfTimber";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { LowArch } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addDormer, addHippedRoof, addPitchedRoof } from "../../../src/architecture/pitchedRoof";
import { addGablePeak } from "../../../src/architecture/romanesque";
import { createTurnedSite } from "../../../src/architecture/turnedSite";
import { addWindowedWall, gridOf } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

export const BEDELL_ID = 723853342;
const BRICK = "brownBrick";
const STONE = "precast";
const WHITE = "paleMetal";
const ROOF = "woodShingle";
const FOOT = 0.5;
const EAVES = 9.5;
export const BEDELL_RIDGE = 15.1;
const EAVES_OUT = 0.5;

const STREET_WING = { x: [155.6, 175], z: [-462, -452] } as const satisfies Plot;
const REAR_WING = { x: [165, 175], z: [-462, -444] } as const satisfies Plot;
const RIDGE_X = 170;
const RIDGE_Z = -457;
const PORCH = { x: [152.6, 162.26], z: [-461.8, -449.4] } as const satisfies Plot;
const PORCH_END = { x: [162.26, 165], z: [-452, -448] } as const satisfies Plot;
const TERRACE = 6.45;
const PIER = { wide: 0.55, top: 7.6, back: -0.45 } as const;
const RAILING = { high: 7.45, spacing: 0.16 } as const;
const PORCH_FLOOR = 3.15;

const TIMBERED = { x: [-2.3, 2.3], z: [-6, 0] } as const satisfies Plot;
const TIMBERED_SITE = createTurnedSite({ center: { x: 163.3, z: -451.1 }, turn: -Math.PI / 4 });
const TIMBERED_PEAK = 13.9;

export const bedellWalls: readonly Ring[] = [STREET_WING, REAR_WING, PORCH, PORCH_END].map(ringOf);

export function buildBedell(): readonly ReadonlyMap<FacadeMaterial, BufferGeometry>[] {
  const kit = createMeshKit<FacadeMaterial>();
  addWalls(kit);
  addRoofs(kit);
  addEndGables(kit);
  addChimneys(kit);
  addPorch(kit);
  const timbered = createMeshKit<FacadeMaterial>();
  addTimberedFront(timbered);
  return [kit.build(), TIMBERED_SITE.place(timbered.build())];
}

const GROUND = { sill: 3.6, height: 1.6 } as const;
const UPSTAIRS = { sill: 7, height: 1.55 } as const;
const wallLook = { foot: FOOT, top: EAVES, wall: BRICK, trim: STONE } as const;

function addWalls(kit: Kit): void {
  const everywhere = (length: number) => gridOf({ rows: [UPSTAIRS, GROUND], bay: 3.3, width: 1.1, panes: [1, 2] }, length);
  for (const [plot, side] of [[STREET_WING, "north"], [REAR_WING, "east"], [REAR_WING, "south"]] as const) {
    const frame = frameOf(plot, side);
    const windows = side === "south" ? everywhere(frame.width).filter(({ opening }) => Math.abs(opening.x - frame.width / 2) > 1.8) : everywhere(frame.width);
    addWindowedWall(kit, frame, { ...wallLook, windows });
  }
  for (const side of ["west", "south"] as const) {
    const frame = frameOf(STREET_WING, side);
    addWindowedWall(kit, frame, { ...wallLook, windows: gridOf({ rows: [UPSTAIRS, GROUND], bay: 2.4, width: 1, panes: [1, 2] }, side === "south" ? 7.4 : frame.width) });
  }
  const court = frameOf(REAR_WING, "west");
  const triple = [-0.8, 0, 0.8].map((aside): WindowSpot => ({ opening: { x: court.width - 2.4 + aside, bottom: 3.7, width: 0.66, height: 1.5 }, panes: [1, 2] }));
  const single = [10.9, court.width - 1.9].map((x): WindowSpot => ({ opening: { x, bottom: UPSTAIRS.sill, width: 1.1, height: UPSTAIRS.height }, panes: [1, 2] }));
  addWindowedWall(kit, court, { ...wallLook, windows: [...triple, ...single] });
  addBox(kit, court, WHITE, { x: court.width - 2.4, bottom: 5.28, top: 5.62, width: 2.7, back: 0, front: 0.12 });
}

const widened = ({ x: [west, east], z: [north, south] }: Plot): Plot => ({ x: [west - EAVES_OUT, east + EAVES_OUT], z: [north - EAVES_OUT, south + EAVES_OUT] });

function addRoofs(kit: Kit): void {
  const roof = { eaves: EAVES, top: BEDELL_RIDGE, material: ROOF } as const;
  addHippedRoof(kit, { ...roof, base: cornersOf(widened(STREET_WING)), crown: cornersOf({ x: [159.4, RIDGE_X], z: [RIDGE_Z, RIDGE_Z] }) });
  addHippedRoof(kit, { ...roof, base: cornersOf(widened(REAR_WING)), crown: cornersOf({ x: [RIDGE_X, RIDGE_X], z: [RIDGE_Z, -448.4] }) });
  for (const [plot, side] of [[STREET_WING, "north"], [STREET_WING, "west"], [STREET_WING, "south"], [REAR_WING, "west"], [REAR_WING, "south"], [REAR_WING, "east"]] as const) {
    const frame = frameOf(plot, side);
    addBox(kit, frame, "bronze", { x: frame.width / 2, bottom: EAVES - 0.16, top: EAVES, width: frame.width + 2 * EAVES_OUT, back: 0, front: EAVES_OUT + 0.06 });
  }
  const dormer = { foot: 10.2, top: 12, peak: 12.8, roof: ROOF, front: WHITE } as const;
  for (const x of [157.9, 160.5]) addDormer(kit, { ...dormer, plot: { x: [x - 0.75, x + 0.75], z: [-455, -452.5] }, side: "south" });
  addDormer(kit, { ...dormer, plot: { x: [165.5, 168], z: [-448.4, -446.9] }, side: "west" });
}

type EndGable = Readonly<{ plot: Plot; side: Side; eaves: number; peak: number }>;
const END_GABLES: readonly EndGable[] = [
  { plot: { x: [155.5, 160.5], z: [-459.9, -455.1] }, side: "west", eaves: 11, peak: 14.8 },
  { plot: { x: [167.6, 172.4], z: [-449, -443.9] }, side: "south", eaves: 11, peak: 14.8 },
  { plot: { x: [163.2, 166.8], z: [-462.1, -457] }, side: "north", eaves: 10.4, peak: 14.2 },
];

function addEndGables(kit: Kit): void {
  for (const { plot, side, eaves, peak } of END_GABLES) {
    const frame = frameOf(plot, side);
    const windows: readonly WindowSpot[] = side === "west" ? [{ opening: { x: 1.4, bottom: 9.75, width: 0.8, height: 1.15 }, panes: [1, 2] }, { opening: { x: 3.2, bottom: 9.75, width: 0.8, height: 1.15 }, panes: [1, 2] }] : [];
    addWindowedWall(kit, frame, { foot: EAVES - 0.6, top: eaves, wall: BRICK, trim: STONE, windows });
    addGablePeak(kit, frame, { base: eaves, peak, wall: BRICK, coping: STONE });
    for (const flank of side === "west" ? (["north", "south"] as const) : (["east", "west"] as const)) addPlainWall(kit, frameOf(plot, flank), { bottom: EAVES - 0.6, top: eaves, material: BRICK });
    addPitchedRoof(kit, { plot, ridge: side === "west" ? "x" : "z", eaves, peak: peak - 0.15, overhang: 0, material: ROOF });
    if (side === "west") addBox(kit, frame, WHITE, { x: frame.width / 2, bottom: 12.4, top: 13.2, width: 0.42, back: 0, front: 0.05 });
  }
}

const CHIMNEYS: readonly Readonly<{ stack: Plot; base: Plot; shoulder: number }>[] = [
  { stack: { x: [169.2, 170.8], z: [-444.4, -443.2] }, base: { x: [168.6, 171.4], z: [-444.2, -443] }, shoulder: 6.4 },
  { stack: { x: [174.3, 175.7], z: [-456.9, -455.1] }, base: { x: [174.6, 176], z: [-457.3, -454.7] }, shoulder: 6.4 },
  { stack: { x: [161.1, 162.9], z: [-462.6, -461.2] }, base: { x: [160.7, 163.3], z: [-462.8, -461.4] }, shoulder: 6.4 },
];

function addChimneys(kit: Kit): void {
  for (const { stack, base, shoulder } of CHIMNEYS) {
    addParapetBlock(kit, { plot: base, foot: FOOT, top: shoulder, drop: 0.05, wall: BRICK, coping: STONE });
    addParapetBlock(kit, { plot: stack, foot: shoulder - 0.2, top: 16.3, drop: 0.2, wall: BRICK, coping: BRICK });
  }
}

const ROUND = { width: 1.75, sill: PORCH_FLOOR, springing: 4.55, rise: 0.875, panes: [3, 3], crown: "round" } as const;
const POINTED = { width: 1.7, sill: 2.7, springing: 4.35, rise: 1.25, panes: [2, 3], crown: "point", isOpen: true } as const;

function addPorch(kit: Kit): void {
  const [west, south, end] = [frameOf(PORCH, "west"), frameOf(PORCH, "south"), frameOf(PORCH_END, "south")];
  const pitch = south.width / 4;
  addPorchWall(kit, west, { arches: [1.6, 4.4, 7.2].map((x) => ({ ...ROUND, x })), piers: [0.28, 3, 5.8, 8.6], pointed: 10.6 });
  addPorchWall(kit, south, { arches: [0, 1, 2, 3].map((step) => ({ ...ROUND, x: (step + 0.5) * pitch, isOpen: true })), piers: [0.28, pitch, 2 * pitch, 3 * pitch, south.width - 0.28] });
  addPorchWall(kit, end, { arches: [], piers: [0.28, end.width - 0.28], pointed: end.width / 2 });
  addPlainWall(kit, frameOf(PORCH, "north"), { bottom: FOOT, top: TERRACE + 0.3, material: BRICK });
  addPlainWall(kit, frameOf(PORCH_END, "west"), { bottom: FOOT, top: TERRACE + 0.3, material: BRICK });
  for (const plot of [PORCH, PORCH_END]) {
    addPlane(kit, { outline: cornersOf(plot), height: TERRACE, material: "roof", facing: "up" });
    addPlane(kit, { outline: cornersOf(plot), height: TERRACE - 0.3, material: "stucco", facing: "down" });
    addPlane(kit, { outline: cornersOf(plot), height: PORCH_FLOOR - 0.05, material: "concrete", facing: "up" });
  }
}

type PorchWall = Readonly<{ arches: readonly LowArch[]; piers: readonly number[]; pointed?: number }>;

function addPorchWall(kit: Kit, frame: FacadeFrame, { arches, piers, pointed }: PorchWall): void {
  const all = pointed === undefined ? arches : [...arches, { ...POINTED, x: pointed }];
  addLowArchWall(kit, frame, { bottom: FOOT, top: TERRACE, depth: 0.45, wall: BRICK, trim: BRICK, arches: all });
  addBox(kit, frame, STONE, { x: frame.width / 2, bottom: TERRACE, top: TERRACE + 0.14, width: frame.width, back: -0.5, front: 0.06 });
  for (const x of piers) {
    addBox(kit, frame, BRICK, { x, bottom: TERRACE, top: PIER.top, width: PIER.wide, back: PIER.back, front: 0.02 });
    addBox(kit, frame, WHITE, { x, bottom: PIER.top, top: PIER.top + 0.12, width: PIER.wide + 0.14, back: PIER.back - 0.07, front: 0.09 });
  }
  if (pointed !== undefined) addPointedBay(kit, frame, pointed);
  piers.slice(1).forEach((x, index) => addIronRail(kit, frame, { left: (piers[index] ?? 0) + PIER.wide / 2, right: x - PIER.wide / 2, bottom: TERRACE + 0.2, top: RAILING.high }));
  for (const { x, width, isOpen } of arches) if (isOpen === true) addIronRail(kit, frame, { left: x - width / 2, right: x + width / 2, bottom: PORCH_FLOOR, top: PORCH_FLOOR + 0.95 });
}

function addPointedBay(kit: Kit, frame: FacadeFrame, x: number): void {
  const [left, right] = [Math.max(0, x - 1.75), Math.min(frame.width, x + 1.8)];
  addBox(kit, frame, BRICK, { x: (left + right) / 2, bottom: TERRACE + 0.02, top: PIER.top + 0.1, width: right - left, back: -0.4, front: 0.03 });
  addBox(kit, frame, WHITE, { x: (left + right) / 2, bottom: PIER.top + 0.1, top: PIER.top + 0.22, width: right - left + 0.1, back: -0.46, front: 0.09 });
  addBox(kit, frame, STONE, { x, bottom: 5.55, top: 5.85, width: 0.22, back: 0, front: 0.08 });
}

type IronRail = Readonly<{ left: number; right: number; bottom: number; top: number }>;

function addIronRail(kit: Kit, frame: FacadeFrame, { left, right, bottom, top }: IronRail): void {
  for (const level of [bottom + 0.06, top]) addBox(kit, frame, "bronze", { x: (left + right) / 2, bottom: level - 0.04, top: level, width: right - left, back: -0.24, front: -0.2 });
  const count = Math.round((right - left) / RAILING.spacing);
  for (let index = 1; index < count; index++) addBox(kit, frame, "bronze", { x: left + (index * (right - left)) / count, bottom, top, width: 0.02, back: -0.23, front: -0.21 });
}

function addTimberedFront(kit: Kit): void {
  const front = frameOf(TIMBERED, "south");
  const middle = front.width / 2;
  addTimberedGable(kit, front, {
    bottom: TERRACE, eaves: 9.4, peak: TIMBERED_PEAK, spacing: 0.76, bands: [8.6, 10.05, 11.75], plaster: BRICK, timber: WHITE,
    windows: [{ x: middle - 0.42, bottom: 10.3, width: 0.62, height: 1.35 }, { x: middle + 0.42, bottom: 10.3, width: 0.62, height: 1.35 }, { x: middle, bottom: 6.65, width: 1.5, height: 1.8 }],
  });
  for (const side of ["east", "west"] as const) addPlainWall(kit, frameOf(TIMBERED, side), { bottom: TERRACE, top: 9.4, material: BRICK });
  addPitchedRoof(kit, { plot: { x: TIMBERED.x, z: [TIMBERED.z[0], 0.35] }, ridge: "z", eaves: 9.4, peak: TIMBERED_PEAK, overhang: 0.3, material: ROOF });
}
