import type { BufferGeometry } from "three";
import { addBox, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { setBack } from "../../../src/architecture/glazedWall";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addDormer, addPitchedRoof, addPointedRoof } from "../../../src/architecture/pitchedRoof";
import { addGablePeak } from "../../../src/architecture/romanesque";
import { addWindowedBlock, addWindowedWall, gridOf } from "../../../src/architecture/windowedBlock";
import type { WindowGrid, WindowSpot } from "../../../src/architecture/windowedBlock";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";
import { addMainFront } from "./medicalEducationOldFront";
import { CHIMNEYS, CORNER_HOUSE, DORMERS, EAST_ARM, EAST_LINK, EAST_WING, FLAT_BLOCKS, FOOT, GROUND, MAIN, MAIN_EAVES, MAIN_PEAK, PORCHES, SITE, WEST_ARM, WEST_LINK, WEST_WING } from "./medicalEducationOldPlan";
import type { Wing } from "./medicalEducationOldPlan";

export const OLD_MEDICAL_EDUCATION_ID = 2083330;
const BRICK = "brick";
const STONE = "precast";
const SLATE = "slateRoof";
const OVERHANG = 0.4;
const WINGS: readonly Wing[] = [WEST_WING, EAST_WING, WEST_ARM, EAST_ARM, WEST_LINK, EAST_LINK];
const WING_WINDOWS: WindowGrid = { rows: [{ sill: 8, height: 2.2 }], bay: 3.1, width: 1.25, panes: [3, 4] };
const BIG_WINDOW = { fromEnd: 2.4, width: 2.7, clear: 4.6 } as const;

const ringThrough = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const oldMedicalEducationWalls: readonly Ring[] = [
  ...[MAIN, ...WINGS.map(({ plot }) => plot), ...PORCHES].map(ringOf),
  ...[...FLAT_BLOCKS, CORNER_HOUSE].map(({ outline }) => ringThrough(outline)),
].map(SITE.ringAt);

export function buildOldMedicalEducation(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addMain(kit);
  for (const wing of WINGS) addWingRoof(kit, wing);
  addLongWing(kit, WEST_WING, "east");
  addLongWing(kit, EAST_WING, "west");
  addArm(kit, WEST_ARM, "west");
  addArm(kit, EAST_ARM, "east");
  for (const { plot } of [WEST_LINK, EAST_LINK]) for (const side of ["north", "south"] as const) addWall(kit, plot, side);
  for (const plot of PORCHES) addPorch(kit, plot);
  addBackBlocks(kit);
  return SITE.place(kit.build());
}

function addWall(kit: Kit, plot: Plot, side: Side, windows?: readonly WindowSpot[]): void {
  const frame = frameOf(plot, side);
  addWindowedWall(kit, frame, { foot: FOOT, top: EAST_WING.eaves, wall: BRICK, trim: STONE, windows: windows ?? gridOf(WING_WINDOWS, frame.width) });
}

function addWingRoof(kit: Kit, { plot, ridge, eaves, peak }: Wing): void {
  addPitchedRoof(kit, { plot, ridge, eaves, peak, overhang: OVERHANG, material: SLATE });
  for (const side of ridge === "z" ? (["east", "west"] as const) : (["north", "south"] as const)) {
    const frame = frameOf(plot, side);
    addBox(kit, frame, "copper", { x: frame.width / 2, bottom: eaves - 0.42, top: eaves - 0.24, width: frame.width, back: 0, front: OVERHANG + 0.06 });
  }
}

const ARCH = { width: 2.7, sill: 7.7, springing: 9.75, rise: 0.75, panes: [4, 3] } as const;
const ARCH_PITCH = 3.6;

function addLongWing(kit: Kit, { plot, eaves, peak }: Wing, inner: "east" | "west"): void {
  const south = frameOf(plot, "south");
  const arches = [-1, 0, 1].map((step) => ({ ...ARCH, x: south.width / 2 + step * ARCH_PITCH }));
  addLowArchWall(kit, south, { bottom: FOOT, top: eaves, depth: 0.4, wall: BRICK, trim: STONE, arches });
  addGablePeak(kit, south, { base: eaves, peak, wall: BRICK, coping: STONE });
  addBox(kit, south, STONE, { x: south.width / 2, bottom: 12.3, top: 13.3, width: 1, back: 0, front: 0.06 });
  addBox(kit, south, STONE, { x: south.width / 2, bottom: peak - 0.3, top: peak + 0.9, width: 0.8, back: -0.5, front: 0.2 });
  addWall(kit, plot, "north");
  addGablePeak(kit, frameOf(plot, "north"), { base: eaves, peak, wall: BRICK, coping: STONE });
  addWall(kit, plot, inner === "east" ? "west" : "east");
  const court = frameOf(plot, inner);
  const x = inner === "east" ? BIG_WINDOW.fromEnd : court.width - BIG_WINDOW.fromEnd;
  const small = gridOf(WING_WINDOWS, court.width).filter(({ opening }) => Math.abs(opening.x - x) > BIG_WINDOW.clear / 2);
  addWall(kit, plot, inner, [{ opening: { x, bottom: 7.8, width: BIG_WINDOW.width, height: 2.6 }, panes: [5, 4] }, ...small]);
  addAtticVents(kit, plot, inner);
}

function addAtticVents(kit: Kit, { x: [west, east] }: Plot, side: "east" | "west"): void {
  const [from, to] = side === "east" ? [east - 3.2, east - 1.7] : [west + 1.7, west + 3.2];
  for (const z of [4, -3]) addDormer(kit, { plot: { x: [from, to], z: [z - 0.7, z + 0.7] }, side, foot: 12, top: 13, peak: 13.4, roof: SLATE });
}

function addArm(kit: Kit, { plot, eaves, peak }: Wing, end: "east" | "west"): void {
  addWall(kit, plot, "north");
  addWall(kit, plot, "south");
  const frame = frameOf(plot, end);
  const door = end === "east" ? { x: 2.4 } : undefined;
  const windows = gridOf(WING_WINDOWS, frame.width).filter(({ opening }) => door === undefined || Math.abs(opening.x - door.x) > 1.8);
  addWindowedWall(kit, frame, { foot: FOOT, top: eaves, wall: BRICK, trim: STONE, windows });
  addGablePeak(kit, frame, { base: eaves, peak, wall: BRICK, coping: STONE });
  if (door !== undefined) addGlassDoors(kit, setBack(frame, -0.1), { x: door.x, floor: 6.1, frameMaterial: "paleMetal" });
}

function addPorch(kit: Kit, plot: Plot): void {
  for (const side of ["south", "east", "west"] as const) addWall(kit, plot, side, side === "south" ? undefined : []);
  addPointedRoof(kit, { corners: cornersOf({ x: [plot.x[0] - OVERHANG, plot.x[1] + OVERHANG], z: [plot.z[0], plot.z[1] + OVERHANG] }), eaves: 10.7, peak: 13.4, material: SLATE });
}

function addMain(kit: Kit): void {
  addMainFront(kit);
  addPitchedRoof(kit, { plot: MAIN, ridge: "x", eaves: MAIN_EAVES, peak: MAIN_PEAK, overhang: OVERHANG, material: SLATE });
  for (const side of ["east", "west"] as const) {
    const frame = frameOf(MAIN, side);
    addWindowedWall(kit, frame, { foot: FOOT, top: MAIN_EAVES, wall: BRICK, trim: STONE, windows: gridOf({ rows: [{ sill: 12, height: 1.9 }], bay: 3.4, width: 1.15, panes: [3, 4] }, frame.width) });
    addGablePeak(kit, frame, { base: MAIN_EAVES, peak: MAIN_PEAK, wall: BRICK, coping: STONE });
  }
  for (const x of DORMERS) addDormer(kit, { plot: { x: [x - 0.85, x + 0.85], z: [-3.6, -0.75] }, side: "south", foot: 15.1, top: 17.1, peak: 18, roof: SLATE });
  for (const x of CHIMNEYS) addParapetBlock(kit, { plot: { x: [x - 0.45, x + 0.45], z: [-4.9, -4.1] }, foot: 17, top: 22.8, drop: 0.1, wall: BRICK, coping: BRICK });
}

function addBackBlocks(kit: Kit): void {
  const gridFor = (sills: readonly number[]): WindowGrid => ({ rows: sills.map((sill) => ({ sill, height: 1.9 })), bay: 3.2, width: 1.25, panes: [2, 4] });
  for (const { outline, top, sills } of FLAT_BLOCKS) addWindowedBlock(kit, { outline, foot: FOOT, top, drop: 0.5, wall: BRICK, trim: STONE, grid: gridFor(sills) });
  const { outline, eaves, peak, sills } = CORNER_HOUSE;
  outline.forEach((from, index) => {
    const frame = facadeFrame(from, requirePresent(outline[(index + 1) % outline.length], "next corner"));
    addWindowedWall(kit, frame, { foot: -1, top: eaves, wall: BRICK, trim: STONE, windows: gridOf(gridFor(sills), frame.width) });
  });
  addPointedRoof(kit, { corners: outline, eaves, peak, material: SLATE });
  addGlassDoors(kit, setBack(facadeFrame({ x: 36.7, z: -60 }, { x: 36.7, z: -46 }), -0.1), { x: 12.6, floor: GROUND - 2.4, frameMaterial: "paleMetal" });
}
