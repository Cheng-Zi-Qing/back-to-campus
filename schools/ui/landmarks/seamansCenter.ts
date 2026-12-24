import { ExtrudeGeometry, Shape } from "three";
import type { BufferGeometry } from "three";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { boxBetween, facadeFrame, placedIn, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening } from "../../../src/architecture/parts";
import type { GroundHeight } from "../../../src/world/buildings/massing";
import type { Ring } from "../../../src/world/rings";
import { addBox, addCurtain, addGlassDoors, addPanedWindow, centersOf, DEEP, frameOf, ringOf, WINDOW_REVEAL } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side, WallLook } from "../../../src/architecture/facade";
import { addAnnex, addLobby, annexFootings, LOBBY } from "./seamansAnnex";

type Block = Plot & Readonly<{ bottom: number; top: number; looks: Readonly<Partial<Record<Side, WallLook>>>; plain: FacadeMaterial }>;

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
  stone: "agedStone", frame: "steel", bay: 4.1, windowWidth: 2.8, panes: [4, 5], dress: "grid",
  rows: [{ sill: -12, height: 2 }, { sill: -8.4, height: 2.95 }, { sill: -4.1, height: 2.95 }],
};
const MODERN: WallLook = {
  stone: "precast", frame: "steel", bay: 4.2, windowWidth: 1.7, panes: [2, 1], dress: "panels",
  rows: [{ sill: -10.6, height: 2.4 }, { sill: -6.2, height: 2.4 }, { sill: -1.8, height: 2.4 }, { sill: 2.6, height: 2.4 }, { sill: 7, height: 2.4 }],
};
const BANDED: WallLook = { ...MODERN, rows: [] };

export const BLOCKS: Readonly<Record<string, Block>> = {
  oldNorth: { x: [-77.7, -15.4], z: [147.7, 163.7], bottom: DEEP, top: 11.8, plain: "smoothStone", looks: { north: CLASSICAL, east: CLASSICAL, west: CLASSICAL } },
  oldEast: { x: [-27, -15.4], z: [163.7, 181], bottom: DEEP, top: 11.8, plain: "smoothStone", looks: { east: CLASSICAL, west: CLASSICAL } },
  center: { x: [-53, -15.4], z: [181, 199.5], bottom: DEEP, top: 11.8, plain: "smoothStone", looks: { east: CLASSICAL } },
  link: { x: [-53, -16.2], z: [199.5, 205.5], bottom: DEEP, top: 12.9, plain: "precast", looks: {} },
  tower: { x: [-40, -16], z: [205.5, 216.5], bottom: DEEP, top: 14.9, plain: "precast", looks: { east: BANDED } },
  laboratories: { x: [-67, -53], z: [168, 245.6], bottom: DEEP, top: 15, plain: "precast", looks: { west: MODERN, south: BANDED } },
  courtWing: { x: [-53, -44.5], z: [205.5, 245.6], bottom: DEEP, top: 11, plain: "precast", looks: { east: MODERN, south: BANDED } },
  court: { x: [-53, -27], z: [163.7, 181], bottom: DEEP, top: 4.8, plain: "precast", looks: {} },
  stairTower: { x: [-82, -77], z: [154, 167.6], bottom: DEEP, top: 10.6, plain: "smoothStone", looks: {} },
  dock: { x: [-77, -66], z: [168, 178], bottom: DEEP, top: -6.4, plain: "precast", looks: {} },
  gardenRoof: { x: [-44.5, -34], z: [216.5, 236.5], bottom: DEEP, top: 1.4, plain: "precast", looks: {} },
  mechanicalNorth: { x: [-108.4, -78.6], z: [147.4, 160.7], bottom: DEEP, top: 0.45, plain: "agedStone", looks: { north: FACTORY, west: FACTORY } },
  mechanicalSouth: { x: [-108.4, -85.2], z: [160.7, 193.1], bottom: DEEP, top: 0.45, plain: "agedStone", looks: { west: FACTORY, south: FACTORY, east: FACTORY } },
};

export function buildSeamansCenter(groundAt: GroundHeight): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const block of Object.values(BLOCKS)) addBlock(kit, block, groundAt);
  addTowerGlass(kit);
  addSouthStrip(kit);
  addPedimentDoor(kit, groundAt);
  addAnnex(kit, groundAt);
  addLobby(kit, groundAt);
  addMechanicalPortal(kit, groundAt);
  return kit.build();
}

function addBlock(kit: Kit, block: Block, groundAt: GroundHeight): void {
  const { x: [west, east], z: [north, south], bottom, top, looks, plain } = block;
  for (const side of ["north", "south", "east", "west"] as const) {
    const look = looks[side];
    const frame = frameOf(block, side);
    if (look === undefined) kit.add(plain, wallGeometry({ width: frame.width, bottom, top, openings: [], reveal: 0 }), frame.matrix);
    else addWall(kit, frame, { look, bottom, top, groundAt });
  }
  kit.add("roof", boxBetween([west + 0.35, top - PARAPET - 0.1, north + 0.35], [east - 0.35, top - PARAPET, south - 0.35]));
  for (const [a, b] of [[[west, north], [east, north + 0.4]], [[west, south - 0.4], [east, south]], [[west, north], [west + 0.4, south]], [[east - 0.4, north], [east, south]]] as const) {
    kit.add(plain, boxBetween([a[0] - 0.05, top - PARAPET, a[1] - 0.05], [b[0] + 0.05, top + 0.12, b[1] + 0.05]));
  }
}

type WallInput = Readonly<{ look: WallLook; bottom: number; top: number; groundAt: GroundHeight }>;
function addWall(kit: Kit, frame: FacadeFrame, { look, bottom, top, groundAt }: WallInput): void {
  const centers = centersOf(frame.width, look.bay);
  const openings = look.rows.filter(({ sill, height }) => sill > bottom && sill + height < top - 0.4).flatMap(({ sill, height }) =>
    centers.flatMap((x): Opening[] => {
      const soil = [-0.5, 0, 0.5].map((share) => {
        const { elements } = placedIn(frame, x + share * look.windowWidth, 0, 0.8);
        return groundAt(elements[12], elements[14]);
      });
      const low = Math.max(sill, ...soil.map((level) => level + CLEAR_OF_GROUND));
      return sill + height - low < LEAST_WINDOW ? [] : [{ x, bottom: low, width: look.windowWidth, height: sill + height - low }];
    }));
  kit.add(look.stone, wallGeometry({ width: frame.width, bottom, top, openings, reveal: WINDOW_REVEAL }), frame.matrix);
  openings.forEach((opening, index) => addPanedWindow(kit, frame, { opening, look, hasBlind: (index * 7) % 5 < 2 }));
  if (look.dress === "classical") addClassicalTrim(kit, frame, centers);
  if (look.dress === "grid") addFactoryTrim(kit, frame, centers);
  if (look.dress === "panels") addPanelLines(kit, frame, { bottom, top, look });
}

function addClassicalTrim(kit: Kit, frame: FacadeFrame, centers: readonly number[]): void {
  const { width } = frame;
  const band = (bottom: number, top: number, front: number): void => addBox(kit, frame, "smoothStone", { x: width / 2, bottom, top, width: width + 2 * front, back: 0, front });
  band(BELT - 0.35, BELT, 0.16);
  band(BELT, BELT + 0.14, 0.3);
  band(CORNICE, CORNICE + 0.3, 0.12);
  band(CORNICE + 0.3, CORNICE + 0.55, 0.32);
  band(CORNICE + 0.55, CORNICE + 0.7, 0.5);
  band(11.62, 11.95, 0.12);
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
  addBox(kit, frame, "agedStone", { x: width / 2, bottom: -8.95, top: -8.6, width: width + 0.3, back: 0, front: 0.16 });
  const edges = [0.5, ...centers.slice(1).map((x, index) => (x + (centers[index] ?? x)) / 2), width - 0.5];
  for (const x of edges) addBox(kit, frame, "agedStone", { x, bottom: -8.6, top: -0.75, width: 0.95, back: 0, front: 0.12 });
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
  const laboratories = frameOf(requireBlock("laboratories"), "south");
  addCurtain(kit, laboratories, { left: laboratories.width * 0.62, right: laboratories.width * 0.86, bottom: -7, top: 13.6, columns: 2, rows: 12 });
  const link = frameOf(requireBlock("link"), "east");
  addCurtain(kit, link, { left: 0.4, right: link.width - 0.4, bottom: -2, top: 10.8, columns: 3, rows: 9 });
}

const PEDIMENT = { z: 173.6, wall: -15.4, half: 2.6, eaves: 11.9, rise: 1.5 } as const;

function addPedimentDoor(kit: Kit, groundAt: GroundHeight): void {
  const { z, wall, half, eaves, rise } = PEDIMENT;
  const frame = facadeFrame({ x: wall, z: z - half }, { x: wall, z: z + half });
  const floor = groundAt(wall + 1.5, z) + 0.2;
  addBox(kit, frame, "smoothStone", { x: half, bottom: DEEP, top: floor, width: 4.4, back: 0, front: 1.7 });
  for (const side of [-1, 1]) {
    addBox(kit, frame, "smoothStone", { x: half + side * 1.6, bottom: floor, top: floor + 3.5, width: 0.8, back: 0, front: 0.75 });
    addBox(kit, frame, "smoothStone", { x: half + side * 2.1, bottom: BELT, top: eaves, width: 0.7, back: 0, front: 0.28 });
  }
  addBox(kit, frame, "smoothStone", { x: half, bottom: floor + 2.7, top: floor + 3.9, width: 4.4, back: 0, front: 0.85 });
  addBox(kit, frame, "smoothStone", { x: half, bottom: eaves, top: eaves + 0.3, width: 5.6, back: -0.6, front: 0.5 });
  const gable = new Shape().moveTo(0, 0).lineTo(2 * half, 0).lineTo(half, rise);
  kit.add("smoothStone", new ExtrudeGeometry(gable, { depth: 0.9, bevelEnabled: false }), placedIn(frame, 0, eaves + 0.3, -0.5));
  addGlassDoors(kit, frame, { x: half, floor });
}

function addMechanicalPortal(kit: Kit, groundAt: GroundHeight): void {
  const frame = facadeFrame({ x: -108.4, z: 193.1 }, { x: -108.4, z: 147.4 });
  const x = frame.width * 0.45;
  const spot = placedIn(frame, x, 0, 1).elements;
  const floor = groundAt(spot[12], spot[14]) + 0.15;
  addBox(kit, frame, "agedStone", { x, bottom: DEEP, top: floor, width: 5.2, back: 0, front: 2 });
  for (const side of [-1, 1]) addBox(kit, frame, "agedStone", { x: x + side * 1.75, bottom: floor, top: floor + 4.7, width: 1.3, back: 0, front: 0.75 });
  addBox(kit, frame, "agedStone", { x, bottom: floor + 3, top: floor + 5.1, width: 3.2, back: 0, front: 0.6 });
  for (const step of [0, 1, 2]) addBox(kit, frame, "agedStone", { x, bottom: floor + 2.95 + step * 0.22, top: floor + 3.17 + step * 0.22, width: 2.2 + step * 0.2, back: 0, front: 0.42 + step * 0.09 });
  addGlassDoors(kit, frame, { x, floor });
}


export const seamansWalls: readonly Ring[] = [...Object.values(BLOCKS), LOBBY, ...annexFootings].map(ringOf);
