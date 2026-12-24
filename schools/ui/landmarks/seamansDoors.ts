import { ExtrudeGeometry, Shape } from "three";
import { addBox, addGlassDoors, addPanedWindow, DEEP } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, WallLook } from "../../../src/architecture/facade";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addCone } from "../../../src/architecture/romanesque";
import type { GroundHeight } from "../../../src/world/buildings/massing";

const STONE: FacadeMaterial = "smoothStone";
const EAST_WALL = -15.4;
const PEDIMENT = { z: 165.5, half: 3.45, face: 0.35, eaves: 11.4, rise: 1.9, cornice: 10.4 } as const;
const SIDE_DOOR_Z = 193;
const NORTH_DOOR = { x: -52.35, wall: 147.7, half: 1.9, rise: 0.2, steps: 6, tread: 0.32 } as const;
const SMALL_PANES: WallLook = { stone: STONE, frame: "sash", bay: 3, windowWidth: 1, panes: [2, 2], rows: [] };

type Door = Readonly<{ x: number; floor: number }>;

function addSteps(kit: Kit, frame: FacadeFrame, { x, floor, count, wide }: Door & Readonly<{ count: number; wide: number }>): void {
  for (let step = 0; step < count; step++) addBox(kit, frame, "precast", { x, bottom: DEEP, top: floor - step * NORTH_DOOR.rise, width: wide, back: 0, front: 0.9 + step * NORTH_DOOR.tread });
}

function addHood(kit: Kit, frame: FacadeFrame, { x, floor }: Door): void {
  for (const side of [-1, 1]) {
    addBox(kit, frame, STONE, { x: x + side * 1.45, bottom: floor, top: floor + 3.3, width: 0.5, back: 0, front: 0.6 });
    addBox(kit, frame, STONE, { x: x + side * 1.45, bottom: floor + 3, top: floor + 3.45, width: 0.62, back: 0, front: 0.78 });
  }
  addBox(kit, frame, STONE, { x, bottom: floor + 3.45, top: floor + 3.8, width: 3.7, back: 0, front: 0.85 });
  addBox(kit, frame, STONE, { x, bottom: floor + 3.8, top: floor + 4, width: 4.2, back: 0, front: 1.1 });
}

function addSmallWindow(kit: Kit, frame: FacadeFrame, { x, floor: bottom, width, height }: Door & Readonly<{ width: number; height: number }>): void {
  addPanedWindow(kit, placedForward(frame), { opening: { x, bottom, width, height }, look: SMALL_PANES, hasBlind: false });
  addBox(kit, frame, STONE, { x, bottom: bottom - 0.2, top: bottom, width: width + 0.5, back: 0, front: PEDIMENT.face + 0.3 });
  addBox(kit, frame, STONE, { x, bottom: bottom + height, top: bottom + height + 0.22, width: width + 0.5, back: 0, front: PEDIMENT.face + 0.25 });
}

const WINDOW_BACK = 0.3;
const placedForward = (frame: FacadeFrame): FacadeFrame => ({ ...frame, matrix: placedIn(frame, 0, 0, PEDIMENT.face + WINDOW_BACK) });

export function addPedimentDoor(kit: Kit, groundAt: GroundHeight): void {
  const { z, half, face, eaves, rise, cornice } = PEDIMENT;
  const frame = facadeFrame({ x: EAST_WALL, z: z - half }, { x: EAST_WALL, z: z + half });
  const floor = groundAt(EAST_WALL + 1.5, z) + 0.6;
  addBox(kit, frame, STONE, { x: half, bottom: DEEP, top: eaves, width: 2 * half, back: 0, front: face });
  for (const side of [-1, 1]) for (let level = 1.3; level < cornice - 0.4; level += 0.5) addBox(kit, frame, STONE, { x: half + side * 2.7, bottom: level, top: level + 0.42, width: 1.7, back: face, front: face + 0.12 });
  addBox(kit, frame, STONE, { x: half, bottom: cornice, top: eaves, width: 2 * half + 0.6, back: 0, front: face + 0.45 });
  const gable = new Shape().moveTo(-0.4, 0).lineTo(2 * half + 0.4, 0).lineTo(half, rise);
  kit.add(STONE, new ExtrudeGeometry(gable, { depth: 1.1, bevelEnabled: false }), placedIn(frame, 0, eaves, -0.3));
  addCone(kit, { x: EAST_WALL + 0.2, z }, { material: STONE, radius: 0.35, bottom: eaves + rise - 0.1, top: eaves + rise + 0.95 });
  const opened: FacadeFrame = { ...frame, matrix: placedIn(frame, 0, 0, face) };
  addSteps(kit, opened, { x: half, floor, count: 3, wide: 5 });
  addHood(kit, opened, { x: half, floor });
  addGlassDoors(kit, opened, { x: half, floor });
  addBox(kit, opened, "curtainGlass", { x: half, bottom: floor + 2.45, top: floor + 3.1, width: 1.95, back: 0.02, front: 0.06 });
  addSmallWindow(kit, frame, { x: half, floor: floor + 4.3, width: 1.1, height: 1.6 });
  addSmallWindow(kit, frame, { x: half, floor: 8.1, width: 2.2, height: 1.3 });
}

export function addSideDoor(kit: Kit, groundAt: GroundHeight): void {
  const frame = facadeFrame({ x: EAST_WALL, z: SIDE_DOOR_Z - 2 }, { x: EAST_WALL, z: SIDE_DOOR_Z + 2 });
  const floor = groundAt(EAST_WALL + 1.5, SIDE_DOOR_Z) + 0.15;
  addGlassDoors(kit, frame, { x: 2, floor });
  addBox(kit, frame, STONE, { x: 2, bottom: floor + 2.7, top: floor + 3.05, width: 3, back: 0, front: 0.5 });
}

export function addNorthDoor(kit: Kit, groundAt: GroundHeight): void {
  const { x, wall, half, rise, steps } = NORTH_DOOR;
  const frame = facadeFrame({ x: x - half, z: wall }, { x: x + half, z: wall });
  const floor = groundAt(x, wall - 3.4) + steps * rise;
  addSteps(kit, frame, { x: half, floor, count: steps, wide: 2.3 });
  for (const side of [-1, 1]) addBox(kit, frame, "steel", { x: half + side * 1.1, bottom: floor + 0.85, top: floor + 0.91, width: 0.05, back: 0, front: 2.2 });
  for (const side of [-1, 1]) addBox(kit, frame, STONE, { x: half + side * 0.95, bottom: floor, top: floor + 3.2, width: 0.32, back: 0, front: 0.22 });
  addGlassDoors(kit, frame, { x: half, floor });
  addBox(kit, frame, "curtainGlass", { x: half, bottom: floor + 2.45, top: floor + 3.15, width: 1.6, back: 0, front: 0.18 });
  addBox(kit, frame, STONE, { x: half, bottom: floor + 3.2, top: floor + 3.7, width: 2.7, back: 0, front: 0.6 });
  addPanedWindow(kit, { ...frame, matrix: placedIn(frame, 0, 0, WINDOW_BACK) }, { opening: { x: half, bottom: floor + 3.9, width: 1.2, height: 1.1 }, look: SMALL_PANES, hasBlind: false });
  addBox(kit, frame, STONE, { x: half, bottom: floor + 5.25, top: floor + 5.6, width: 2, back: 0, front: 0.35 });
}
