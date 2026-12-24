import type { BufferGeometry } from "three";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { boxBetween, facadeFrame, placedIn, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening } from "../../../src/architecture/parts";
import type { GroundHeight } from "../../../src/world/buildings/massing";
import type { Ring } from "../../../src/world/rings";
import { addBox, addCurtain, addGlassDoors, addPanedWindow, centersOf, DEEP, frameOf, ringOf, WINDOW_REVEAL } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side, WallLook } from "../../../src/architecture/facade";
import { addNorthDoor, addPedimentDoor, addSideDoor } from "./seamansDoors";
import { addOldRoofs, addShedRoof } from "./seamansRoofs";
import { addSillStain } from "../../../src/architecture/sillStain";
import { addAnnex, addLobby, annexFootings, LOBBY } from "./seamansAnnex";

type Block = Plot & Readonly<{ bottom: number; top: number; looks: Readonly<Partial<Record<Side, WallLook>>>; plain: FacadeMaterial; parapet?: number; centers?: Readonly<Partial<Record<Side, readonly number[]>>>; crest?: Readonly<Partial<Record<Side, number>>> }>;

const SILL_RUN_OFF = { drop: 0.75, strength: 0.6, material: "smoothStone" } as const;
const LEDGE_RUN_OFF = { drop: 0.5, strength: 0.4, material: "smoothStone" } as const;
const LEAST_WINDOW = 0.9;
const CLEAR_OF_GROUND = 0.25;
const PARAPET = 0.7;
export const BELT = 1.1;
const CORNICE = 9.7;

const CLASSICAL: WallLook = {
  stone: "smoothStone", frame: "sash", bay: 2.92, windowWidth: 1.4, panes: [2, 2], dress: "classical",
  rows: [{ sill: -7.2, height: 2.7 }, { sill: -2.9, height: 2.6 }, { sill: 1.5, height: 2.4 }, { sill: 5.8, height: 2.4 }],
};
const FACTORY: WallLook = {
  stone: "smoothStone", frame: "steel", bay: 3.1, windowWidth: 2.1, panes: [3, 5], dress: "grid",
  rows: [{ sill: -12, height: 2.4 }, { sill: -8.4, height: 2.95 }, { sill: -4.1, height: 2.95 }],
};
const BRICK_END: WallLook = { ...FACTORY, stone: "buffBrick", bay: 4.1, windowWidth: 1.7 };
const CAPITOL: WallLook = { ...CLASSICAL, windowWidth: 1.8 };
const MODERN: WallLook = {
  stone: "precast", frame: "steel", bay: 4.2, windowWidth: 1.7, panes: [2, 1], dress: "panels",
  rows: [{ sill: -10.6, height: 2.4 }, { sill: -6.2, height: 2.4 }, { sill: -1.8, height: 2.4 }, { sill: 2.6, height: 2.4 }, { sill: 7, height: 2.4 }],
};
const LABORATORY: WallLook = {
  stone: "zincPanel", frame: "lightMetal", bay: 3.3, windowWidth: 1.5, panes: [2, 1], dress: "panels",
  rows: [{ sill: -6.6, height: 1.9 }, { sill: -2.9, height: 1.9 }, { sill: 1, height: 1.9 }, { sill: 4.9, height: 1.9 }, { sill: 11, height: 2.9 }],
};
const BANDED: WallLook = { ...MODERN, rows: [] };
const LOW_PARAPET = 0.3;
const oldStone = { bottom: DEEP, top: 11.4, plain: "smoothStone", parapet: LOW_PARAPET } as const;
const laboratory = { bottom: DEEP, top: 13.3, plain: "zincPanel", parapet: 0.1, looks: { west: LABORATORY }, crest: { west: 15.2 } } as const;

export const BLOCKS: Readonly<Record<string, Block>> = {
  oldNorth: { ...oldStone, x: [-77.7, -15.4], z: [147.7, 163.7], looks: { north: CLASSICAL, east: CAPITOL, west: CLASSICAL }, centers: { east: [2.2, 5.8, 9.5, 12.9] } },
  oldEast: { ...oldStone, x: [-27, -15.4], z: [163.7, 181], looks: { east: CAPITOL, west: CLASSICAL }, centers: { east: [6.7, 10.1, 13.6] } },
  center: { ...oldStone, x: [-54.4, -15.4], z: [181, 199.5], looks: { east: CAPITOL }, centers: { east: [3.3, 6.9, 16.5] } },
  centerEnd: { ...oldStone, x: [-24, -15.4], z: [199.5, 203], looks: { east: CAPITOL }, centers: { east: [1.5] } },
  link: { x: [-53, -16.2], z: [199.5, 205.5], bottom: DEEP, top: 13.6, plain: "precast", looks: {}, parapet: LOW_PARAPET },
  tower: { x: [-40, -16], z: [205.5, 216.5], bottom: DEEP, top: 14.9, plain: "precast", looks: { east: BANDED }, parapet: LOW_PARAPET },
  laboratoryStep: { x: [-67, -53], z: [163.7, 167.5], bottom: DEEP, top: 9.4, plain: "zincPanel", looks: {}, parapet: LOW_PARAPET },
  courtHead: { x: [-51, -40], z: [205.5, 210], bottom: DEEP, top: 12.7, plain: "precast", looks: {}, parapet: LOW_PARAPET },
  laboratoryFoot: { x: [-67, -53], z: [167.5, 173.5], bottom: DEEP, top: 12.7, plain: "zincPanel", looks: {}, parapet: LOW_PARAPET },
  laboratoryNorth: { ...laboratory, x: [-67.4, -54.4], z: [173.5, 199.7] },
  laboratoryGlass: { x: [-66, -53], z: [199.7, 205.5], bottom: DEEP, top: 12.7, plain: "zincPanel", looks: {}, parapet: LOW_PARAPET },
  laboratorySouth: { ...laboratory, x: [-68, -54.4], z: [205.5, 239] },
  laboratoryEnd: { x: [-67, -51], z: [239, 245.6], bottom: DEEP, top: 9.8, plain: "precast", looks: { south: BANDED } },
  courtEdge: { x: [-54.4, -51], z: [205.5, 239], bottom: DEEP, top: 12.7, plain: "precast", looks: {}, parapet: LOW_PARAPET },
  courtWing: { x: [-51, -44.5], z: [205.5, 245.6], bottom: DEEP, top: 9.8, plain: "precast", looks: { east: MODERN, south: BANDED } },
  court: { x: [-54.4, -27], z: [163.7, 181], bottom: DEEP, top: 5.7, plain: "precast", looks: {} },
  stairTower: { x: [-82, -77], z: [154, 167.6], bottom: DEEP, top: 10.6, plain: "smoothStone", looks: {} },
  dock: { x: [-77, -67], z: [168, 178], bottom: DEEP, top: -6.4, plain: "precast", looks: {} },
  gardenRoof: { x: [-44.5, -35.8], z: [216.5, 245.6], bottom: DEEP, top: 1.4, plain: "precast", looks: {}, parapet: LOW_PARAPET },
  mechanicalNorth: { x: [-108.4, -78.6], z: [147.4, 160.7], bottom: DEEP, top: 0.45, plain: "smoothStone", looks: { north: FACTORY, west: FACTORY } },
  mechanicalSouth: { x: [-108.4, -85.2], z: [160.7, 193.1], bottom: DEEP, top: 0.45, plain: "buffBrick", looks: { west: FACTORY, south: BRICK_END, east: BRICK_END } },
};
export const NORTH_DOOR_COLUMN = 8;

export function buildSeamansCenter(groundAt: GroundHeight): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const block of Object.values(BLOCKS)) addBlock(kit, block, groundAt);
  addTowerGlass(kit);
  addSouthStrip(kit);
  addPedimentDoor(kit, groundAt);
  addSideDoor(kit, groundAt);
  addNorthDoor(kit, groundAt);
  addOldRoofs(kit);
  for (const name of ["laboratoryNorth", "laboratorySouth"]) addShedRoof(kit, requireBlock(name));
  addAnnex(kit, groundAt);
  addLobby(kit, groundAt);
  addMechanicalPortal(kit, groundAt);
  return kit.build();
}

function addBlock(kit: Kit, block: Block, groundAt: GroundHeight): void {
  const { x: [west, east], z: [north, south], bottom, top, looks, plain, parapet = PARAPET, centers = {}, crest = {} } = block;
  for (const side of ["north", "south", "east", "west"] as const) {
    const look = looks[side];
    const frame = frameOf(block, side);
    const wallTop = crest[side] ?? top;
    if (look === undefined) kit.add(plain, wallGeometry({ width: frame.width, bottom, top, openings: [], reveal: 0 }), frame.matrix);
    else addWall(kit, frame, { look, bottom, top: wallTop, groundAt, centers: centers[side] ?? centersOf(frame.width, look.bay), isNorthFront: block === BLOCKS.oldNorth && side === "north" });
  }
  kit.add("roof", boxBetween([west + 0.35, top - parapet - 0.1, north + 0.35], [east - 0.35, top - parapet, south - 0.35]));
  for (const [a, b] of [[[west, north], [east, north + 0.4]], [[west, south - 0.4], [east, south]], [[west, north], [west + 0.4, south]], [[east - 0.4, north], [east, south]]] as const) {
    kit.add(plain, boxBetween([a[0] - 0.05, top - parapet, a[1] - 0.05], [b[0] + 0.05, top + 0.12, b[1] + 0.05]));
  }
}

type WallInput = Readonly<{ look: WallLook; bottom: number; top: number; groundAt: GroundHeight; centers: readonly number[]; isNorthFront: boolean }>;
function addWall(kit: Kit, frame: FacadeFrame, { look, bottom, top, groundAt, centers, isNorthFront }: WallInput): void {
  const openings = look.rows.filter(({ sill, height }) => sill > bottom && sill + height < top - 0.4).flatMap(({ sill, height }) =>
    centers.flatMap((x, column): Opening[] => {
      if (isNorthFront && column === NORTH_DOOR_COLUMN && sill < BELT) return [];
      const soil = [-0.5, 0, 0.5].map((share) => {
        const { elements } = placedIn(frame, x + share * look.windowWidth, 0, 0.8);
        return groundAt(elements[12], elements[14]);
      });
      const low = Math.max(sill, ...soil.map((level) => level + CLEAR_OF_GROUND));
      return sill + height - low < LEAST_WINDOW ? [] : [{ x, bottom: low, width: look.windowWidth, height: sill + height - low }];
    }));
  kit.add(look.stone, wallGeometry({ width: frame.width, bottom, top, openings, reveal: WINDOW_REVEAL }), frame.matrix);
  openings.forEach((opening, index) => addPanedWindow(kit, frame, { opening, look, hasBlind: (index * 7) % 5 < 2 }));
  if (look.dress === "classical") {
    addClassicalTrim(kit, frame, centers);
    addRunOff(kit, frame, openings);
  }
  if (look.dress === "grid") addFactoryTrim(kit, frame, centers);
  if (look.dress === "panels") addPanelLines(kit, frame, { bottom, top, look });
}

function addRunOff(kit: Kit, frame: FacadeFrame, openings: readonly Opening[]): void {
  for (const { x, bottom, width } of openings) addSillStain(kit, frame, { x, width: width + 0.35, top: bottom - 0.12, ...SILL_RUN_OFF });
  for (const top of [BELT - 0.35, CORNICE]) addSillStain(kit, frame, { x: frame.width / 2, width: frame.width, top, ...LEDGE_RUN_OFF });
}

function addClassicalTrim(kit: Kit, frame: FacadeFrame, centers: readonly number[]): void {
  const { width } = frame;
  const band = (bottom: number, top: number, front: number): void => addBox(kit, frame, "smoothStone", { x: width / 2, bottom, top, width: width + 2 * front, back: 0, front });
  band(BELT - 0.35, BELT, 0.16);
  band(BELT, BELT + 0.14, 0.3);
  band(CORNICE, CORNICE + 0.3, 0.12);
  band(CORNICE + 0.3, CORNICE + 0.55, 0.32);
  band(CORNICE + 0.55, CORNICE + 0.7, 0.5);
  band(11.1, 11.5, 0.14);
  for (const x of centers) {
    addBox(kit, frame, "smoothStone", { x, bottom: 4.35, top: 5.2, width: 1.5, back: 0, front: 0.05 });
    addBox(kit, frame, "smoothStone", { x, bottom: 4.52, top: 5.03, width: 1.1, back: 0.05, front: 0.09 });
  }
  if (width < 20) return;
  const reach = (centers[0] ?? 0) - 0.95;
  for (let level = BELT + 0.2; level < CORNICE - 0.4; level += 0.5) {
    for (const x of [reach / 2, width - reach / 2]) addBox(kit, frame, "smoothStone", { x, bottom: level, top: level + 0.42, width: reach, back: 0, front: 0.07 });
  }
}

function addFactoryTrim(kit: Kit, frame: FacadeFrame, centers: readonly number[]): void {
  const { width } = frame;
  addBox(kit, frame, "smoothStone", { x: width / 2, bottom: -8.95, top: -8.6, width: width + 0.3, back: 0, front: 0.16 });
  const edges = [0.5, ...centers.slice(1).map((x, index) => (x + (centers[index] ?? x)) / 2), width - 0.5];
  for (const x of edges) addBox(kit, frame, "smoothStone", { x, bottom: -8.6, top: -0.75, width: 0.95, back: 0, front: 0.12 });
}

function addPanelLines(kit: Kit, frame: FacadeFrame, { bottom, top, look }: Readonly<{ bottom: number; top: number; look: WallLook }>): void {
  for (let level = bottom + 2.1; level < top - 0.5; level += look.rows.length === 0 ? 2.2 : 4.4) {
    addBox(kit, frame, look.stone, { x: frame.width / 2, bottom: level, top: level + 0.12, width: frame.width, back: 0, front: 0.1 });
  }
}

function addTowerGlass(kit: Kit): void {
  const frame = frameOf(requireBlock("tower"), "south");
  const bay = frame.width / 4;
  for (let index = 0; index < 4; index++) {
    const [left, right] = [index * bay + 0.35, (index + 1) * bay - 0.35];
    addCurtain(kit, frame, { left, right, bottom: LOBBY.top, top: 11.6, columns: 2, rows: 8 });
    addBox(kit, frame, "door", { x: (left + right) / 2, bottom: 11.7, top: 14, width: right - left, back: 0, front: 0.04 });
    addBox(kit, frame, "steel", { x: (left + right) / 2, bottom: 9.3, top: 9.4, width: right - left + 0.3, back: 0, front: 1.1 });
    addBox(kit, frame, "steel", { x: (left + right) / 2, bottom: 6.1, top: 6.2, width: right - left + 0.3, back: 0, front: 1.1 });
  }
}

const requireBlock = (name: string): Block => {
  const block = BLOCKS[name];
  if (block === undefined) throw new Error(`Unknown engineering block ${name}`);
  return block;
};

function addSouthStrip(kit: Kit): void {
  const end = frameOf(requireBlock("laboratoryEnd"), "south");
  addCurtain(kit, end, { left: end.width * 0.62, right: end.width * 0.86, bottom: -7, top: 8.6, columns: 2, rows: 9 });
  const between = frameOf(requireBlock("laboratoryGlass"), "west");
  addCurtain(kit, between, { left: 0.2, right: between.width - 0.2, bottom: -7.5, top: 12.3, columns: 4, rows: 18 });
  const link = frameOf(requireBlock("link"), "east");
  addCurtain(kit, link, { left: 3.7, right: link.width - 0.2, bottom: -2, top: 10.8, columns: 3, rows: 9 });
}

function addMechanicalPortal(kit: Kit, groundAt: GroundHeight): void {
  const frame = facadeFrame({ x: -108.4, z: 193.1 }, { x: -108.4, z: 147.4 });
  const x = frame.width * 0.585;
  const spot = placedIn(frame, x, 0, 1).elements;
  const floor = groundAt(spot[12], spot[14]) + 0.15;
  addBox(kit, frame, "smoothStone", { x, bottom: DEEP, top: floor, width: 5.2, back: 0, front: 2 });
  for (const side of [-1, 1]) addBox(kit, frame, "smoothStone", { x: x + side * 1.75, bottom: floor, top: floor + 4.7, width: 1.3, back: 0, front: 0.75 });
  addBox(kit, frame, "smoothStone", { x, bottom: floor + 3, top: floor + 5.1, width: 3.2, back: 0, front: 0.6 });
  for (const step of [0, 1, 2]) addBox(kit, frame, "smoothStone", { x, bottom: floor + 2.95 + step * 0.22, top: floor + 3.17 + step * 0.22, width: 2.2 + step * 0.2, back: 0, front: 0.42 + step * 0.09 });
  addGlassDoors(kit, frame, { x, floor });
}


export const seamansWalls: readonly Ring[] = [...Object.values(BLOCKS), LOBBY, ...annexFootings].map(ringOf);
