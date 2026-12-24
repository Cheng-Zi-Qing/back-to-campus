import { ExtrudeGeometry, Shape } from "three";
import type { BufferGeometry } from "three";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { LowArch } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addPlainWall } from "../../../src/architecture/parapetBlock";
import { placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addPitchedRoof } from "../../../src/architecture/pitchedRoof";
import { addGablePeak } from "../../../src/architecture/romanesque";
import { addLouveredSteeple, addOpenShutters } from "../../../src/architecture/steeple";
import { createTurnedSite } from "../../../src/architecture/turnedSite";
import type { Ring } from "../../../src/world/rings";

export const DANFORTH_ID = 119257548;
const BRICK = "redBrick";
const WHITE = "paleMetal";
const ROOF = "slateRoof";
const FOOT = -15.2;
const FLOOR = -14.35;
const EAVES = -10.5;
const RIDGE = -7.6;

const SITE = createTurnedSite({ center: { x: -264.97, z: -110.34 }, turn: Math.PI / 4 });
const NAVE = { x: [-4.29, 4.29], z: [-5.5, 5.5] } as const satisfies Plot;
const APSE = { x: [-1.95, 2.3], z: [-6.85, -5.4] } as const satisfies Plot;
const OVERHANG = { side: 0.45, gable: 0.5 } as const;
const HALF = NAVE.x[1];
const roofAt = (aside: number): number => RIDGE - (Math.abs(aside) * (RIDGE - EAVES)) / HALF;

export const danforthWalls: readonly Ring[] = [NAVE, APSE].map((plot) => SITE.ringAt(ringOf(plot)));

export function buildDanforthChapel(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const side of ["east", "west"] as const) addLongSide(kit, frameOf(NAVE, side));
  addFront(kit, frameOf(NAVE, "south"));
  const back = frameOf(NAVE, "north");
  addPlainWall(kit, back, { bottom: FOOT, top: EAVES, material: BRICK });
  addGablePeak(kit, back, { base: EAVES - 0.2, peak: RIDGE - 0.32, wall: BRICK, coping: BRICK });
  addRoof(kit);
  addApse(kit);
  addLouveredSteeple(kit, { center: { x: 0, z: 2.9 }, width: 1.95, foot: -8.6, shoulder: -6.85, cornice: -4.4, tip: -1.95, finial: -0.7, body: WHITE, roof: ROOF, dark: "darkRoof" });
  addBox(kit, frameOf(NAVE, "east"), "precast", { x: 1.6, bottom: FOOT, top: -13, width: 1.1, back: 0.9, front: 1.7 });
  return SITE.place(kit.build());
}

const SIDE_WINDOW = { width: 1.05, sill: -13.35, springing: -11.75, rise: 0.525, panes: [2, 4], crown: "round" } as const;
const SHUTTER_WIDTH = 0.5;
const STRIP_OUT = 0.13;
const TRIM_WIDTH = 0.24;

function addLongSide(kit: Kit, frame: FacadeFrame): void {
  const pitch = frame.width / 3;
  const centers = [0.5, 1.5, 2.5].map((share) => share * pitch);
  addLowArchWall(kit, frame, { bottom: FOOT, top: EAVES, depth: 0.4, wall: BRICK, trim: WHITE, arches: centers.map((x): LowArch => ({ ...SIDE_WINDOW, x })) });
  for (const x of centers) {
    addOpenShutters(kit, frame, { x, sill: SIDE_WINDOW.sill, springing: SIDE_WINDOW.springing, rise: SIDE_WINDOW.rise, halfOpening: SIDE_WINDOW.width / 2 + TRIM_WIDTH, width: SHUTTER_WIDTH, material: WHITE });
    addBox(kit, frame, WHITE, { x, bottom: SIDE_WINDOW.sill - 0.12, top: SIDE_WINDOW.sill, width: SIDE_WINDOW.width + 0.5, back: 0, front: 0.14 });
  }
  for (const x of [0.35, pitch, 2 * pitch, frame.width - 0.35]) addBox(kit, frame, BRICK, { x, bottom: FOOT, top: EAVES - 0.2, width: 0.62, back: 0, front: STRIP_OUT });
  addBox(kit, frame, BRICK, { x: frame.width / 2, bottom: EAVES - 0.42, top: EAVES - 0.14, width: frame.width, back: 0, front: STRIP_OUT + 0.02 });
  addBox(kit, frame, WHITE, { x: frame.width / 2, bottom: EAVES - 0.5, top: EAVES - 0.32, width: frame.width + 2 * OVERHANG.gable, back: OVERHANG.side - 0.08, front: OVERHANG.side });
  addBox(kit, frame, "bronze", { x: frame.width / 2, bottom: EAVES - 0.42, top: EAVES - 0.3, width: frame.width + 2 * OVERHANG.gable, back: OVERHANG.side, front: OVERHANG.side + 0.12 });
}

const BAY = { half: 1.45, out: STRIP_OUT } as const;
const DOOR: LowArch = { x: BAY.half, width: 1.5, sill: FLOOR, springing: -11.9, rise: 0.75, panes: [2, 1], crown: "round", isOpen: true };

function addFront(kit: Kit, frame: FacadeFrame): void {
  addPlainWall(kit, frame, { bottom: FOOT, top: EAVES, material: BRICK });
  addGablePeak(kit, frame, { base: EAVES - 0.2, peak: RIDGE - 0.32, wall: BRICK, coping: BRICK });
  const bay = frameOf({ x: [-BAY.half, BAY.half], z: [NAVE.z[1], NAVE.z[1] + BAY.out] }, "south");
  addLowArchWall(kit, bay, { bottom: FOOT, top: roofAt(BAY.half) - 0.2, depth: BAY.out, wall: BRICK, trim: WHITE, arches: [DOOR] });
  addWhiteDoor(kit, bay);
  const plaque = new Shape().moveTo(-0.48, 0).lineTo(0.48, 0).absarc(0, 0, 0.48, 0, Math.PI, false);
  kit.add("precast", new ExtrudeGeometry(plaque, { depth: 0.05, bevelEnabled: false }), placedIn(bay, bay.width / 2, -10.55, 0));
  for (const x of [0.35, frame.width - 0.35]) addBox(kit, frame, BRICK, { x, bottom: FOOT, top: EAVES - 0.05, width: 0.7, back: 0, front: STRIP_OUT });
  addRakeBoards(kit, frame);
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: FOOT, top: FLOOR, width: 2.4, back: 0, front: 1.3 });
}

function addWhiteDoor(kit: Kit, bay: FacadeFrame): void {
  const { x, width, springing, rise } = DOOR;
  addBox(kit, bay, WHITE, { x, bottom: FLOOR, top: springing, width, back: -0.1, front: -0.05 });
  for (const side of [-1, 1]) {
    for (const [bottom, top] of [[FLOOR + 0.2, FLOOR + 1], [FLOOR + 1.15, springing - 0.2]] as const) addBox(kit, bay, WHITE, { x: x + side * 0.37, bottom, top, width: 0.5, back: -0.05, front: -0.02 });
    addBox(kit, bay, "bronze", { x: x + side * 0.07, bottom: FLOOR + 0.95, top: FLOOR + 1.15, width: 0.04, back: -0.05, front: 0.02 });
  }
  const fan = new Shape().moveTo(-width / 2, 0).lineTo(width / 2, 0).absarc(0, 0, rise, 0, Math.PI, false);
  kit.add("curtainGlass", new ExtrudeGeometry(fan, { depth: 0.02, bevelEnabled: false }), placedIn(bay, x, springing, -0.1));
  addBox(kit, bay, WHITE, { x, bottom: springing - 0.04, top: springing + 0.06, width, back: -0.1, front: 0 });
  for (const turn of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
    const spoke = new Shape().moveTo(-0.025, 0).lineTo(0.025, 0).lineTo(0.025, rise).lineTo(-0.025, rise).lineTo(-0.025, 0);
    const placement = placedIn(bay, x, springing, -0.08);
    kit.add(WHITE, new ExtrudeGeometry(spoke, { depth: 0.04, bevelEnabled: false }).rotateZ(turn - Math.PI / 2), placement);
  }
}

function addRakeBoards(kit: Kit, frame: FacadeFrame): void {
  const middle = frame.width / 2;
  const reach = HALF + OVERHANG.side;
  const chevron = new Shape().moveTo(-reach, roofAt(reach) - 0.04).lineTo(0, RIDGE - 0.04).lineTo(reach, roofAt(reach) - 0.04).lineTo(reach, roofAt(reach) - 0.36).lineTo(0, RIDGE - 0.4).lineTo(-reach, roofAt(reach) - 0.36).lineTo(-reach, roofAt(reach) - 0.04);
  kit.add(WHITE, new ExtrudeGeometry(chevron, { depth: OVERHANG.gable - 0.02, bevelEnabled: false }), placedIn(frame, middle, 0, 0));
}

function addRoof(kit: Kit): void {
  const plot: Plot = { x: NAVE.x, z: [NAVE.z[0] - 0.3, NAVE.z[1] + OVERHANG.gable] };
  addPitchedRoof(kit, { plot, ridge: "z", eaves: EAVES, peak: RIDGE, overhang: OVERHANG.side, material: ROOF });
  addRakeBoards(kit, frameOf({ x: NAVE.x, z: [NAVE.z[0] + 0.2, 0] }, "north"));
}

function addApse(kit: Kit): void {
  const eaves = EAVES - 0.9;
  for (const side of ["east", "west", "north"] as const) addPlainWall(kit, frameOf(APSE, side), { bottom: FOOT, top: eaves, material: BRICK });
  addGablePeak(kit, frameOf(APSE, "north"), { base: eaves, peak: eaves + 1.4, wall: BRICK, coping: WHITE });
  addPitchedRoof(kit, { plot: APSE, ridge: "z", eaves, peak: eaves + 1.5, overhang: 0.2, material: ROOF });
}

const SHRUBS = [
  [2.6, 6.6, 1.1], [3.9, 7, 0.9], [-2.6, 6.5, 1], [-3.9, 6.8, 0.8], [5.4, 4.9, 1.9], [5.6, 3.2, 2.1], [5.5, 0.9, 1.7], [6.9, 4, 0.8], [7, 2.2, 0.9], [6.8, 0.2, 0.8], [5.6, -1.2, 1.3], [-5.4, 3.6, 1.2], [-5.5, 0, 1.4], [-5.4, -3.4, 1.2],
] as const;
export const danforthPlants = SHRUBS.map(([x, z, height]) => ({ ...SITE.spotAt({ x, z }), height, crownRadius: height * 0.6, species: "shrub" as const }));
