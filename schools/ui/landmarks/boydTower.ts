import { CylinderGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addShield } from "../../../src/architecture/collegiateGothic";
import { addBox, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { addCrocketedTurret, addGabledButtress, addTraceryBand } from "../../../src/architecture/gothicTower";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { LowArch } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import type { FacadeFrame } from "../../../src/architecture/parts";

export const GENERAL_HOSPITAL_ID = 473458738;
export const ROY_CARVER_PAVILION_ID = 4734587381;
export const BOYD_TOWER_CENTER = { x: -954, z: 21 } as const;
const STONE = "agedStone";
const HALF = 5.5;
const TURRET_AT = 5;
const plotOutBy = (out: number): Plot => ({ x: [BOYD_TOWER_CENTER.x - HALF - out, BOYD_TOWER_CENTER.x + HALF + out], z: [BOYD_TOWER_CENTER.z - HALF - out, BOYD_TOWER_CENTER.z + HALF + out] });
const TIP = 52;
const NEEDLE = 1.3;
const FOOT = 30;
const BELFRY = 36;
const LIGHTS = 42.9;
const PARAPET = 44.7;
const TOP = 46.5;
const WALL = 0.9;

export function buildBoydTower(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const side of ["north", "south", "east", "west"] as const) {
    addFace(kit, frameOf(plotOutBy(0), side));
    addShields(kit, side);
  }
  for (const x of [-TURRET_AT, TURRET_AT]) {
    for (const z of [-TURRET_AT, TURRET_AT]) {
      addCrocketedTurret(kit, { center: { x: BOYD_TOWER_CENTER.x + x, z: BOYD_TOWER_CENTER.z + z }, radius: 1.05, foot: FOOT, courses: [BELFRY, LIGHTS, PARAPET, TOP], neck: 47.3, crown: 49.9, tip: TIP, stone: STONE });
      kit.add("steel", new CylinderGeometry(0.03, 0.05, NEEDLE, 6), new Matrix4().makeTranslation(BOYD_TOWER_CENTER.x + x, TIP + NEEDLE / 2, BOYD_TOWER_CENTER.z + z));
    }
  }
  return kit.build();
}

const CORNER_FACE = 1.55;
const CENTRAL_FACE = 1.35;

function addShields(kit: Kit, side: "north" | "south" | "east" | "west"): void {
  const corners = frameOf(plotOutBy(CORNER_FACE), side);
  for (const x of [HALF - TURRET_AT, HALF + TURRET_AT]) addShield(kit, corners, { x: x + CORNER_FACE, y: 41.4, height: 0.7, stone: STONE });
  const central = frameOf(plotOutBy(CENTRAL_FACE), side);
  for (const y of [36.6, 39, 41.6]) addShield(kit, central, { x: HALF + CENTRAL_FACE, y, height: 0.62, stone: STONE });
}

const MULLIONS = [1.6, 3.25, 7.75, 9.4] as const;
const LANCETS = [2.45, 4.05, 6.95, 8.55] as const;
const PAIR = 0.36;

function addFace(kit: Kit, frame: FacadeFrame): void {
  const lancets = LANCETS.map((x): LowArch => ({ x, width: 1.02, sill: BELFRY + 0.5, springing: 41.4, rise: 0.95, panes: [1, 1], crown: "point", isOpen: true }));
  const lights = LANCETS.flatMap((middle) => [-PAIR, PAIR].map((aside): LowArch => ({ x: middle + aside, width: 0.42, sill: LIGHTS + 0.2, springing: 44, rise: 0.35, panes: [1, 1], crown: "point", isOpen: true })));
  addLowArchWall(kit, frame, { bottom: FOOT, top: LIGHTS, depth: WALL, wall: STONE, trim: STONE, arches: lancets });
  addLowArchWall(kit, frame, { bottom: LIGHTS, top: PARAPET, depth: WALL, wall: STONE, trim: STONE, arches: lights });
  addBox(kit, frame, STONE, { x: HALF, bottom: PARAPET, top: TOP, width: frame.width, back: -WALL, front: 0 });
  addTraceryBand(kit, frame, { left: 1.4, right: 2 * HALF - 1.4, bottom: PARAPET, top: TOP - 0.2, bay: 0.8, stone: STONE });
  addTraceryBand(kit, frame, { left: 1.4, right: 2 * HALF - 1.4, bottom: 33.6, top: BELFRY - 0.1, bay: 0.8, stone: STONE });
  for (const [level, out] of [[BELFRY, 0.22], [LIGHTS - 0.1, 0.12], [PARAPET - 0.1, 0.22], [TOP - 0.15, 0.26]] as const) addBox(kit, frame, STONE, { x: HALF, bottom: level - 0.05, top: level + 0.17, width: frame.width, back: -WALL, front: out });
  for (const x of MULLIONS) addBox(kit, frame, STONE, { x, bottom: BELFRY, top: TOP, width: 0.2, back: -0.05, front: 0.24 });
  addGabledButtress(kit, frame, { x: HALF, width: 1.05, foot: FOOT, stages: [{ top: 43.4, out: 1.35 }, { top: 47.4, out: 0.6 }], gable: 0.95, stone: STONE });
  for (const x of [HALF - TURRET_AT, HALF + TURRET_AT]) addGabledButtress(kit, frame, { x, width: 1.15, foot: FOOT, stages: [{ top: 38.6, out: 2.1 }, { top: 43.6, out: 1.55 }], gable: 1.1, stone: STONE });
}
