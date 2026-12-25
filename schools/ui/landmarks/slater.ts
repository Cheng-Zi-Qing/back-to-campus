import type { BufferGeometry } from "three";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { mirrorParts } from "../../../src/architecture/mirroredParts";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { wallGeometry } from "../../../src/architecture/parts";
import type { Opening } from "../../../src/architecture/parts";
import { addStepRail } from "../../../src/architecture/stepRail";
import { addBench, addLitterBin, addRaisedBed } from "../../../src/architecture/yardFurniture";
import type { Deck } from "../../../src/world/bridges";
import type { PavedQuad } from "../../../src/world/brickPaving";
import type { Ring } from "../../../src/world/rings";
import { acrossOf, addLowTop, addSteps, addStripTower, BRICK, DARK_STRIP, LEVEL, PORCH, porchDecks, RAIL, ringFrom, STONE, towerWalls } from "./stripTower";
import type { StripTower } from "./stripTower";

export const SLATER_ID = 116893715;

const FROM_RIENOW = { shiftX: 2.3, acrossZ: 622 } as const;
const TOWER: StripTower = {
  northCoolers: ["right", "both", "left", "none", "both", "both", "both"],
  slot: { z: [268.3, 270.7], strips: [{ ...DARK_STRIP, x: 1.2, width: 2.2, bottom: 8.1 }] },
  steps: { x: -731.5, half: 4.9, top: PORCH.floor, front: 260.2, rise: 0.165, tread: 0.38, count: 7, rails: [-1, -0.5, 0, 0.5, 1] },
};
const toHere = (ring: Ring): Ring => ring.map(([x, z]) => [x + FROM_RIENOW.shiftX, FROM_RIENOW.acrossZ - z] as const).reverse();

const ENTRANCE_BLOCK: Plot = { x: [-739.8, -721.5], z: [337.7, 345] };
const ANNEX: Plot = { x: [-722.9, -711.1], z: [332.7, 340.9] };
const ANNEX_TOP = 5.4;
const STEPS = { x: -726.8, half: 2.6, top: 3.95, front: 335.1, rise: 0.17, tread: 0.42, count: 11, rails: [0] } as const;
const SIDE_DOOR = { plot: { x: [-776.5, -770], z: [351.3, 353.7] }, floor: 5.6, head: 7.7 } as const;
const SIDE_RAMP = { x: -778.9, half: 0.75, from: 353.9, to: 361.4, low: 4.9 } as const;

export const slaterWalls: readonly Ring[] = [...towerWalls(TOWER).map(toHere), ...[ENTRANCE_BLOCK, ANNEX].map((plot) => ringFrom(cornersOf(plot)))];
export const slaterDecks: readonly Deck[] = [
  ...porchDecks(TOWER).map((deck) => ({ ...deck, points: deck.points.map(({ x, y, z }) => ({ x: x + FROM_RIENOW.shiftX, y, z: FROM_RIENOW.acrossZ - z })) })),
  { points: [{ x: STEPS.x, y: STEPS.top - STEPS.count * STEPS.rise, z: STEPS.front - STEPS.count * STEPS.tread }, { x: STEPS.x, y: STEPS.top, z: STEPS.front }, { x: STEPS.x, y: STEPS.top, z: ENTRANCE_BLOCK.z[0] - 0.1 }], width: 2 * STEPS.half, kind: "path" },
  { points: [{ x: SIDE_RAMP.x, y: SIDE_RAMP.low, z: SIDE_RAMP.to }, { x: SIDE_RAMP.x, y: SIDE_DOOR.floor, z: SIDE_RAMP.from }, { x: SIDE_RAMP.x, y: SIDE_DOOR.floor, z: 352.5 }, { x: SIDE_DOOR.plot.x[0] - 0.2, y: SIDE_DOOR.floor, z: 352.5 }], width: 2 * SIDE_RAMP.half, kind: "path" },
];

const PLANTER = [{ x: -723.3, z: 328.4 }, { x: -721.6, z: 326.6 }, { x: -719.6, z: 326.8 }, { x: -718.1, z: 329 }, { x: -718.1, z: 332.6 }, { x: -723.3, z: 332.6 }] as const;
export const slaterBrick: readonly PavedQuad[] = [
  [[-729.2, 323.4], [-726.8, 323.7], [-726.8, 326], [-729.2, 325.7]],
  [[-720.6, 324.5], [-706.3, 326.3], [-706.6, 328.6], [-720.6, 326.4]],
  [[-706, 326.4], [-698.4, 327.4], [-698.9, 329.5], [-706.3, 328.7]],
];
const shrub = (x: number, z: number, height: number) => ({ x, z, height, crownRadius: height * 0.55, species: "shrub" as const });
export const slaterPlants = [shrub(-722.2, 330.4, 1.2), shrub(-720.6, 330.6, 1.3), shrub(-719.2, 330.9, 1.2), shrub(-721.4, 328.6, 0.9)];

export function buildSlater(): readonly ReadonlyMap<FacadeMaterial, BufferGeometry>[] {
  const tower = createMeshKit<FacadeMaterial>();
  addStripTower(tower, TOWER);
  const front = createMeshKit<FacadeMaterial>();
  addEntranceBlock(front);
  addAnnex(front);
  addEntranceSteps(front);
  addSideDoor(front);
  addRaisedBed(front, { outline: PLANTER, ground: 1.2, top: 2.35, wall: "rubbleStone" });
  addLitterBin(front, { x: -730.6, z: 327.8, ground: 1.95 });
  addBench(front, { x: -716.2, z: 328, ground: 1.45, turn: Math.PI });
  return [mirrorParts(tower.build(), FROM_RIENOW), front.build()];
}

const GLASS_DOOR = { x: 5.05, width: 3.4, top: 7.9 } as const;
const STONE_WINDOW = { x: 13.95, width: 4.1, bottom: 5.4, top: 7.75 } as const;
const GARAGE = { x: 14.3, width: 7.6, floor: 1.35, head: 4.7, door: { x: 13.5, width: 1.1 }, shutters: [{ x: 11.6, width: 2.2 }, { x: 16.4, width: 3.3 }] } as const;

function addEntranceBlock(kit: Kit): void {
  const frame = frameOf(ENTRANCE_BLOCK, "north");
  const opening: Opening = { x: GLASS_DOOR.x, bottom: STEPS.top, width: GLASS_DOOR.width, height: GLASS_DOOR.top - STEPS.top };
  kit.add(BRICK, wallGeometry({ width: frame.width, bottom: LEVEL.foot, top: LEVEL.low, openings: [opening], reveal: 0.35 }), frame.matrix);
  for (const side of ["east", "west"] as const) kit.add(BRICK, wallGeometry({ width: frameOf(ENTRANCE_BLOCK, side).width, bottom: LEVEL.foot, top: LEVEL.low, openings: [], reveal: 0 }), frameOf(ENTRANCE_BLOCK, side).matrix);
  addLowTop(kit, ENTRANCE_BLOCK, ["north", "west", "east"]);
  const inside = frameOf({ ...ENTRANCE_BLOCK, z: [ENTRANCE_BLOCK.z[0] + 0.35, ENTRANCE_BLOCK.z[1]] }, "north");
  addCurtain(kit, inside, { left: opening.x - opening.width / 2, right: opening.x + opening.width / 2, bottom: opening.bottom, top: GLASS_DOOR.top, columns: 4, rows: 2, frameMaterial: "steel" });
  addGlassDoors(kit, inside, { x: opening.x, floor: opening.bottom, frameMaterial: "steel" });

  const { x, width, bottom, top } = STONE_WINDOW;
  addBox(kit, frame, STONE, { x, bottom: bottom - 0.15, top: top + 0.15, width: width + 0.3, back: 0, front: 0.32 });
  const pane = frameOf({ ...ENTRANCE_BLOCK, z: [ENTRANCE_BLOCK.z[0] - 0.3, ENTRANCE_BLOCK.z[1]] }, "north");
  addCurtain(kit, pane, { left: x - width / 2, right: x + width / 2, bottom, top, columns: 4, rows: 1, glass: "glass", frameMaterial: "bronze" });

  addBox(kit, frame, "door", { x: GARAGE.x, bottom: GARAGE.floor, top: GARAGE.head, width: GARAGE.width, back: 0, front: 0.05 });
  for (const shutter of GARAGE.shutters) for (let slat = 0; slat < 10; slat++) addBox(kit, frame, "darkRoof", { ...shutter, bottom: GARAGE.floor + slat * 0.32, top: GARAGE.floor + slat * 0.32 + 0.29, back: 0.05, front: 0.1 });
  addBox(kit, frame, "darkRoof", { ...GARAGE.door, bottom: GARAGE.floor, top: GARAGE.floor + 2.2, back: 0.05, front: 0.09 });
}

function addAnnex(kit: Kit): void {
  for (const side of ["north", "east", "west"] as const) {
    const frame = frameOf(ANNEX, side);
    kit.add(BRICK, wallGeometry({ width: frame.width, bottom: 0, top: ANNEX_TOP, openings: [], reveal: 0 }), frame.matrix);
    addBox(kit, frame, STONE, { ...acrossOf(frame), bottom: ANNEX_TOP - 0.12, top: ANNEX_TOP, back: -0.35, front: 0.05 });
  }
  const roof = frameOf(ANNEX, "north");
  addBox(kit, roof, "roof", { ...acrossOf(roof), bottom: ANNEX_TOP - 0.4, top: ANNEX_TOP - 0.1, back: ANNEX.z[0] - ANNEX.z[1], front: -0.3 });
  for (const side of [-1, 1]) addBox(kit, roof, "darkRoof", { x: 5.7 + side * 0.56, bottom: 1.3, top: 4.8, width: 1.09, back: 0, front: 0.06 });
}

function addEntranceSteps(kit: Kit): void {
  const landing: Plot = { x: [STEPS.x - STEPS.half, STEPS.x + STEPS.half], z: [STEPS.front, ENTRANCE_BLOCK.z[0]] };
  const front = frameOf(landing, "north");
  const deep = landing.z[1] - landing.z[0];
  addBox(kit, front, "concrete", { ...acrossOf(front), bottom: LEVEL.foot, top: STEPS.top, back: -deep, front: 0 });
  addSteps(kit, front, { ...STEPS, x: STEPS.half, front: 0 });
  const walls = [{ x: -0.2, runs: [[-deep, 1.9, 5.4], [1.9, 5.5, 4.5]] }, { x: front.width + 0.2, runs: [[-deep, 4.1, 5.4], [4.1, 5.6, 4.5]] }] as const;
  for (const { x, runs } of walls) for (const [from, to, top] of runs) {
    addBox(kit, front, BRICK, { x, bottom: LEVEL.foot, top: top - 0.16, width: 0.36, back: from, front: to });
    addBox(kit, front, STONE, { x, bottom: top - 0.16, top, width: 0.44, back: from, front: to + 0.04 });
  }
}

function addSideDoor(kit: Kit): void {
  const { plot, floor, head } = SIDE_DOOR;
  const frame = frameOf(plot, "west");
  addBox(kit, frame, "door", { x: frame.width / 2, bottom: floor, top: head, width: 1.1, back: 0, front: 0.06 });
  const { x, half, from, to, low } = SIDE_RAMP;
  const down = frameOf({ x: [x - half, x + half], z: [plot.z[0], from] }, "south");
  const [landing, length, drop] = [from - plot.z[0], to - from, floor - low];
  addBox(kit, down, "concrete", { x: half, bottom: 3.5, top: floor, width: 2 * half, back: -landing, front: 0 });
  addBox(kit, frame, "concrete", { ...acrossOf(frame), bottom: 3.5, top: floor, back: 0, front: 1.7 });
  const slabs = 20;
  for (let slab = 0; slab < slabs; slab++) addBox(kit, down, "concrete", { x: half, bottom: 3.5, top: floor - ((slab + 0.5) / slabs) * drop, width: 2 * half, back: (slab * length) / slabs, front: ((slab + 1) * length) / slabs });
  const outer = 2 * half - 0.05;
  for (let bay = 0; bay < 4; bay++) addStepRail(kit, down, { x: outer, floor: floor - (bay * drop) / 4, run: [(bay * length) / 4, ((bay + 1) * length) / 4], drop: drop / 4, high: 1, material: RAIL });
  addStepRail(kit, down, { x: outer, floor, run: [-landing, 0], drop: 0, high: 1, material: RAIL });
}
