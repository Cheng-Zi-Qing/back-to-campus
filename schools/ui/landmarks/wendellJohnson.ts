import type { BufferGeometry } from "three";
import { requirePresent } from "../../../src/invariant";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn, sweepGeometry, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addPierWall } from "../../../src/architecture/pierWall";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";
import { acrossOf } from "./stripTower";
import { ENTRANCE, LEVEL, OUTLINE, SITE, SOUTH_WALL, stripsOf, VESTIBULE, WEST_WALL, westStrips, WING_EAST_WALL } from "./wendellJohnsonPlan";
import { addWendellJohnsonYard, ENCLOSURE, wendellJohnsonSteps } from "./wendellJohnsonYard";

export const WENDELL_JOHNSON_ID = 116181510;

const BRICK: FacadeMaterial = "redBrick";
const STONE: FacadeMaterial = "sandPrecast";
const DOOR: FacadeMaterial = "paleDoor";
const ringOf = (points: readonly PlanPoint[]): Ring => points.map(({ x, z }) => [x, z] as const);

const [NORTH_JAMB, SOUTH_JAMB] = ENTRANCE.z;
const withEntrance = [...OUTLINE, { x: 0, z: SOUTH_JAMB }, { x: ENTRANCE.depth, z: SOUTH_JAMB }, { x: ENTRANCE.depth, z: NORTH_JAMB }, { x: 0, z: NORTH_JAMB }];
export const wendellJohnsonWalls: readonly Ring[] = [ringOf(withEntrance), ringOf(cornersOf(VESTIBULE)), ringOf(cornersOf(ENCLOSURE))].map(SITE.ringAt);
const MIDDLE = (NORTH_JAMB + SOUTH_JAMB) / 2;
const deckAt = (points: readonly (readonly [x: number, y: number, z: number])[], width: number): Deck => ({ kind: "path", width, points: points.map(([x, y, z]) => ({ ...SITE.spotAt({ x, z }), y })) });
export const wendellJohnsonDecks: readonly Deck[] = [
  deckAt([[-5, 4.15, MIDDLE], [-0.4, LEVEL.lobby, MIDDLE], [ENTRANCE.depth - 0.2, LEVEL.lobby, MIDDLE]], 5.2),
  ...wendellJohnsonSteps.map(({ points, width }) => deckAt(points, width)),
];

export function buildWendellJohnson(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  OUTLINE.forEach((_, index) => addWall(kit, index));
  addRoofs(kit);
  addPlinths(kit);
  addEntrance(kit);
  addVestibule(kit);
  addNorthDoor(kit);
  addEastDoor(kit);
  addSouthDoor(kit);
  addLouvers(kit);
  addWendellJohnsonYard(kit);
  return SITE.place(kit.build());
}

function wallFrame(index: number): Readonly<{ frame: FacadeFrame; end: PlanPoint; runsAlongX: boolean }> {
  const [start, end] = [requirePresent(OUTLINE[index], "wall start"), requirePresent(OUTLINE[(index + 1) % OUTLINE.length], "wall end")];
  return { frame: facadeFrame(start, end), end, runsAlongX: Math.abs(start.z - end.z) < 0.01 };
}

function addWall(kit: Kit, index: number): void {
  if (index === WEST_WALL) return addWestWall(kit);
  const { frame, end, runsAlongX } = wallFrame(index);
  addPierWall(kit, frame, { bottom: LEVEL.foot, top: LEVEL.brick, strips: stripsOf(index, end, runsAlongX) });
}

function addWestWall(kit: Kit): void {
  const pieces = [{ from: 0, to: SOUTH_JAMB, bottom: LEVEL.foot }, { from: SOUTH_JAMB, to: NORTH_JAMB, bottom: ENTRANCE.head }, { from: NORTH_JAMB, to: -62.46, bottom: LEVEL.foot }] as const;
  for (const { from, to, bottom } of pieces) {
    const strips = westStrips.filter(({ along }) => along < from && along > to).map(({ along, ...strip }) => ({ ...strip, x: along - to }));
    addPierWall(kit, facadeFrame({ x: 0, z: from }, { x: 0, z: to }), { bottom, top: LEVEL.brick, strips });
  }
}

const CORNICE = [{ out: 0, y: 15.1 }, { out: 0.22, y: 15.1 }, { out: 0.22, y: 15.25 }, { out: 0.12, y: 15.25 }, { out: 0.12, y: 16.05 }, { out: 0.24, y: 16.05 }, { out: 0.24, y: LEVEL.top }, { out: -0.4, y: LEVEL.top }, { out: -0.4, y: LEVEL.roof }] as const;
const RAISED_ROOF = { plot: { x: [17.6, 33], z: [-41.4, -27.6] }, top: 16 } as const;
const PENTHOUSE = { plot: { x: [7.4, 18.6], z: [-42.8, -21.4] }, core: { x: [7.8, 18.2], z: [-37, -27.6] }, top: 19.1 } as const;
const SIDES = ["north", "east", "south", "west"] as const;

function addRoofs(kit: Kit): void {
  kit.add(STONE, sweepGeometry({ path: OUTLINE, closed: true, profile: CORNICE }));
  addPlane(kit, { outline: OUTLINE, height: LEVEL.roof, material: "darkRoof", facing: "up" });
  const raised = frameOf(RAISED_ROOF.plot, "south");
  addBox(kit, raised, "darkRoof", { ...acrossOf(raised), bottom: LEVEL.roof - 0.1, top: RAISED_ROOF.top, back: RAISED_ROOF.plot.z[0] - RAISED_ROOF.plot.z[1], front: 0 });
  const core = frameOf(PENTHOUSE.core, "south");
  addBox(kit, core, "sageSteel", { ...acrossOf(core), bottom: LEVEL.roof, top: PENTHOUSE.top, back: PENTHOUSE.core.z[0] - PENTHOUSE.core.z[1], front: 0 });
  for (const side of SIDES) {
    const frame = frameOf(PENTHOUSE.plot, side);
    addBox(kit, frame, "sageSteel", { ...acrossOf(frame), bottom: LEVEL.roof, top: PENTHOUSE.top - 0.05, back: -0.12, front: 0 });
    const ribs = Math.floor(frame.width / 0.6);
    for (let rib = 0; rib <= ribs; rib++) addBox(kit, frame, "sageSteel", { x: (rib * frame.width) / ribs, bottom: LEVEL.roof, top: PENTHOUSE.top, width: 0.16, back: 0, front: 0.16 });
  }
}

const PLINTH = { out: 0.4, west: -36 } as const;

function addPlinths(kit: Kit): void {
  const profile = [{ out: PLINTH.out, y: LEVEL.foot }, { out: PLINTH.out, y: LEVEL.plinth - 0.08 }, { out: 0, y: LEVEL.plinth }];
  const west = [{ x: 0, z: PLINTH.west }, { x: 0, z: -62.46 }, { x: 2.2, z: -62.46 }];
  const east = [{ x: 17.5, z: -62.5 }, { x: 17.5, z: VESTIBULE.z[0] }];
  for (const path of [west, east]) kit.add(BRICK, sweepGeometry({ path, closed: false, profile }));
  const southEnd = frameOf({ x: [-PLINTH.out, 0], z: [-62.46, PLINTH.west] }, "south");
  addBox(kit, southEnd, BRICK, { ...acrossOf(southEnd), bottom: LEVEL.foot, top: LEVEL.plinth - 0.02, back: -0.2, front: 0 });
}

const CANOPY = { plot: { x: [-2, 0], z: [-34.1, -26.8] }, bottom: 7.55, top: 8.25 } as const;

function addEntrance(kit: Kit): void {
  const recess: Plot = { x: [ENTRANCE.depth, 4], z: ENTRANCE.z };
  const back = frameOf(recess, "west");
  const doors = { x: (ENTRANCE.doors[0] + ENTRANCE.doors[1]) / 2 - NORTH_JAMB, width: ENTRANCE.doors[1] - ENTRANCE.doors[0] };
  kit.add(BRICK, wallGeometry({ width: back.width, bottom: LEVEL.lobby, top: ENTRANCE.head, openings: [{ x: doors.x, width: doors.width, bottom: LEVEL.lobby, height: 2.55 }], reveal: 0.2 }), back.matrix);
  for (let leaf = 0; leaf < 4; leaf++) addDoorLeaf(kit, back, { x: doors.x + (leaf - 1.5) * (doors.width / 4), width: doors.width / 4, floor: LEVEL.lobby, high: 2.1, out: -0.2 });
  addBox(kit, back, "glass", { x: doors.x, bottom: LEVEL.lobby + 2.1, top: LEVEL.lobby + 2.55, width: doors.width, back: -0.2, front: -0.14 });
  for (const share of [-0.5, 0, 0.5]) addBox(kit, back, DOOR, { x: doors.x + share * (doors.width - 0.08), bottom: LEVEL.lobby + 2.1, top: LEVEL.lobby + 2.55, width: 0.08, back: -0.14, front: -0.1 });
  const jambs: Plot = { x: [0, ENTRANCE.depth], z: ENTRANCE.z };
  for (const [side, z] of [["north", SOUTH_JAMB], ["south", NORTH_JAMB]] as const) {
    const jamb = frameOf({ ...jambs, z: [z, z] }, side);
    kit.add(BRICK, wallGeometry({ width: jamb.width, bottom: LEVEL.foot, top: ENTRANCE.head, openings: [], reveal: 0 }), jamb.matrix);
  }
  const front = frameOf(jambs, "west");
  addBox(kit, front, STONE, { ...acrossOf(front), bottom: ENTRANCE.head - 0.25, top: ENTRANCE.head, back: -ENTRANCE.depth, front: 0 });
  addBox(kit, front, "concrete", { ...acrossOf(front), bottom: 3.8, top: LEVEL.lobby, back: -ENTRANCE.depth, front: 0.3 });
  const canopy = frameOf(CANOPY.plot, "west");
  addBox(kit, canopy, STONE, { ...acrossOf(canopy), bottom: CANOPY.bottom, top: CANOPY.top, back: -2, front: 0 });
}

type Leaf = Readonly<{ x: number; width: number; floor: number; high: number; out: number }>;
function addDoorLeaf(kit: Kit, frame: FacadeFrame, { x, width, floor, high, out }: Leaf): void {
  addBox(kit, frame, DOOR, { x, bottom: floor, top: floor + high, width: width - 0.02, back: out, front: out + 0.06 });
  addBox(kit, frame, "glass", { x, bottom: floor + 0.25, top: floor + high - 0.15, width: width - 0.28, back: out + 0.06, front: out + 0.07 });
}

export const wendellJohnsonLetters: readonly Sign[] = [{
  width: 5, height: 0.62, color: "#3a332c",
  lines: [{ text: "WENDELL  JOHNSON", font: "700 34px Futura, 'Century Gothic', sans-serif", baseline: 48 }, { text: "SPEECH  &  HEARING  CENTER", font: "700 50px Futura, 'Century Gothic', sans-serif", baseline: 108 }],
  matrix: SITE.matrix.clone().multiply(placedIn(frameOf(CANOPY.plot, "west"), 3.65, 7.9, 0.02)),
}];

function addVestibule(kit: Kit): void {
  const [glassTop, slabTop] = VESTIBULE.slab;
  for (const side of ["north", "east"] as const) {
    const frame = frameOf(VESTIBULE, side);
    addBox(kit, frame, "concrete", { ...acrossOf(frame), bottom: 3.5, top: LEVEL.lobby + 0.1, back: -0.3, front: 0 });
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: LEVEL.lobby + 0.1, top: glassTop, columns: side === "east" ? 4 : 2, rows: 1, frameMaterial: "lightMetal" });
    addBox(kit, frame, STONE, { ...acrossOf(frame), bottom: glassTop, top: slabTop, back: -0.4, front: 0.25 });
    addBox(kit, frame, "lightMetal", { ...acrossOf(frame), bottom: 6.95, top: 7.03, back: 0.08, front: 0.17 });
  }
  const above = frameOf(VESTIBULE, "east");
  addBox(kit, above, STONE, { ...acrossOf(above), bottom: glassTop + 0.05, top: slabTop - 0.05, back: VESTIBULE.x[0] - VESTIBULE.x[1], front: 0 });
  addDoorLeaf(kit, above, { x: 1.8, width: 1.05, floor: LEVEL.lobby + 0.1, high: 2.2, out: 0.15 });
}

const NORTH_DOOR = { index: 4, x: 1.55, floor: 2.75, high: 2.1 } as const;

function addNorthDoor(kit: Kit): void {
  const { frame } = wallFrame(NORTH_DOOR.index);
  const { x, floor, high } = NORTH_DOOR;
  addDoorLeaf(kit, frame, { x, width: 0.95, floor, high, out: 0 });
  addBox(kit, frame, "glass", { x, bottom: floor + high + 0.02, top: 5.25, width: 0.95, back: 0, front: 0.05 });
}

const EAST_DOOR = { x: 6.62, floor: 8.1, width: 1.6, high: 2.1, canopy: { bottom: 10.45, top: 11, width: 4.8, front: 1.6 } } as const;

function addEastDoor(kit: Kit): void {
  const { frame } = wallFrame(WING_EAST_WALL);
  const { x, floor, width, high, canopy } = EAST_DOOR;
  for (const side of [-1, 1]) addDoorLeaf(kit, frame, { x: x + (side * width) / 4, width: width / 2, floor, high, out: 0 });
  addBox(kit, frame, "glass", { x, bottom: floor + high, top: canopy.bottom, width, back: 0, front: 0.05 });
  addBox(kit, frame, STONE, { x, bottom: canopy.bottom, top: canopy.top, width: canopy.width, back: 0, front: canopy.front });
}

const DOCK_CANOPY = { x: [2.15, 7.6], bottom: 10.4, top: 11.05, front: 2.2 } as const;

function addSouthDoor(kit: Kit): void {
  const { frame } = wallFrame(SOUTH_WALL);
  const from = 2.15;
  addDoorLeaf(kit, frame, { x: 8.65 - from, width: 0.95, floor: 7.85, high: 2.2, out: 0 });
  addBox(kit, frame, "glass", { x: 8.65 - from, bottom: 10.08, top: 10.45, width: 0.95, back: 0, front: 0.05 });
  addBox(kit, frame, "redDoor", { x: 6.1 - from, bottom: 7.85, top: 10.05, width: 1.55, back: 0, front: 0.06 });
  addBox(kit, frame, "darkRoof", { x: 6.1 - from, bottom: 7.85, top: 10.05, width: 0.03, back: 0.06, front: 0.07 });
  const [left, right] = DOCK_CANOPY.x;
  addBox(kit, frame, STONE, { x: (left + right) / 2 - from, bottom: DOCK_CANOPY.bottom, top: DOCK_CANOPY.top, width: right - left, back: 0, front: DOCK_CANOPY.front });
}

const LOUVERS = [{ wall: WING_EAST_WALL, x: 12.1, bottom: 7.4, top: 7.85, width: 1.2 }, { wall: 7, x: 2.3, bottom: 13.45, top: 14, width: 1.2 }] as const;

function addLouvers(kit: Kit): void {
  for (const { wall, x, bottom, top, width } of LOUVERS) {
    const { frame } = wallFrame(wall);
    addBox(kit, frame, "darkRoof", { x, bottom, top, width, back: 0, front: 0.02 });
    for (let slat = 0; slat < 5; slat++) addBox(kit, frame, "lightMetal", { x, bottom: bottom + slat * 0.1, top: bottom + slat * 0.1 + 0.05, width, back: 0.02, front: 0.06 });
  }
}
