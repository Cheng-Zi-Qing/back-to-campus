import type { BufferGeometry } from "three";
import { frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addPitchedRoof } from "../../../src/architecture/pitchedRoof";
import { addGablePeak } from "../../../src/architecture/romanesque";
import { addWindowedBlock, addWindowedWall, gridOf } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addNorthCorner, addPavilion } from "./currierPavilion";
import { BAY, CORE_EAST, CORE_WEST, DORMERS, EAST_WING, FOOT, GROUND_ROW, LIGHT_WELL, MATERIAL, NORTH_CORNER, NORTH_CORNER_SITE, NORTH_SEAM, NORTH_WING, PAVILION, PAVILION_SITE, PENTHOUSE, REAR_STAIR, RIDGE, SOUTH_WING, STAIR, UPPER_ROWS, WALL_TOP, WEST_AREAWAY } from "./currierPlan";
import { addEastFront, addLoadingDock, addStreetEdge } from "./currierEast";
import { addRaisedRears } from "./currierRear";
import { addPicnicTables, addSouthDoorBay, addSouthTerrace } from "./currierSouthDoor";
import { addDormerRow, addDressedWall, archAt, evenBays, spreadBays } from "./currierWall";
import type { Bay, Corner } from "./currierWall";

const { brick, stone, roof } = MATERIAL;
const EAVES_OUT = 0.6;
const BASEMENT_ROW = { sill: 1.6, height: 1.7 } as const;

export const currierWalls: readonly Ring[] = [
  ...[SOUTH_WING, NORTH_WING, EAST_WING, BAY, STAIR, WEST_AREAWAY, LIGHT_WELL].map(ringOf),
  ...[CORE_WEST, CORE_EAST].map((outline) => outline.map(({ x, z }) => [x, z] as const)),
  PAVILION_SITE.ringAt(ringOf(PAVILION)),
  NORTH_CORNER_SITE.ringAt(ringOf(NORTH_CORNER)),
];

export function buildCurrier(): readonly ReadonlyMap<FacadeMaterial, BufferGeometry>[] {
  const wings = createMeshKit<FacadeMaterial>();
  addWings(wings);
  addCore(wings);
  addSouthTerrace(wings);
  addPicnicTables(wings);
  addLoadingDock(wings);
  addStreetEdge(wings);
  const [pavilion, northCorner] = [createMeshKit<FacadeMaterial>(), createMeshKit<FacadeMaterial>()];
  addPavilion(pavilion);
  addNorthCorner(northCorner);
  return [wings.build(), PAVILION_SITE.place(pavilion.build()), NORTH_CORNER_SITE.place(northCorner.build())];
}

const [NARROW, WIDE] = [1.15, 2.1];
const NORTH_WEST = { count: 7, pitch: 4.4, width: 1.9, archWidth: 1.5 } as const;

const BASEMENT_LIGHTS = [48.7, 39.7] as const;
const BASEMENT_LIGHT = { width: 2.2, sill: 1.9, springing: 2.78, rise: 0.02, panes: [3, 1], trim: MATERIAL.white } as const;

function addStreetWall(kit: Kit, frame: FacadeFrame, { bays = evenBays(frame.width), corners }: Readonly<{ bays?: readonly Bay[]; corners: readonly Corner[] }>): void {
  addDressedWall(kit, frame, { bays, arches: bays.map(({ x }) => archAt(x)), corners });
}

function addSouthFront(kit: Kit): void {
  const south = SOUTH_WING.z[1];
  const [west, east] = [facadeFrame({ x: BAY.x[0], z: south }, { x: SOUTH_WING.x[0], z: south }), facadeFrame({ x: SOUTH_WING.x[1], z: south }, { x: BAY.x[1], z: south })];
  addStreetWall(kit, west, { bays: spreadBays({ from: 0.6, to: west.width, count: 7, widths: [NARROW, WIDE] }), corners: ["start"] });
  addStreetWall(kit, east, { bays: spreadBays({ from: 0.6, to: 28.6, count: 9, widths: [NARROW, WIDE] }), corners: [] });
  addSouthDoorBay(kit);
}

function addNorthFront(kit: Kit): void {
  const north = NORTH_WING.z[0];
  addStreetWall(kit, facadeFrame({ x: NORTH_SEAM, z: north }, { x: NORTH_WING.x[1], z: north }), { corners: ["end"] });
  const west = facadeFrame({ x: NORTH_WING.x[0], z: north }, { x: NORTH_SEAM, z: north });
  const { count, pitch, width, archWidth } = NORTH_WEST;
  const bays = spreadBays({ from: 0, to: west.width, count, pitch, widths: [width] });
  addDressedWall(kit, west, { bays, arches: [...bays.map(({ x }) => archAt(x, archWidth)), ...BASEMENT_LIGHTS.map((x) => ({ ...BASEMENT_LIGHT, x: NORTH_SEAM - x }))], corners: ["end"] });
}

function addCourtWall(kit: Kit, plot: Plot, side: Side): void {
  const frame = frameOf(plot, side);
  const rows = side === "west" && plot !== EAST_WING ? [...UPPER_ROWS, GROUND_ROW, BASEMENT_ROW] : [...UPPER_ROWS, GROUND_ROW];
  addWindowedWall(kit, frame, { foot: FOOT, top: WALL_TOP, wall: brick, trim: stone, windows: gridOf({ rows, bay: 3.1, width: 1.3, panes: [1, 2] }, frame.width) });
}

function addWings(kit: Kit): void {
  addSouthFront(kit);
  addNorthFront(kit);
  addEastFront(kit);
  addCourtWall(kit, SOUTH_WING, "north");
  addCourtWall(kit, NORTH_WING, "south");
  addCourtWall(kit, EAST_WING, "west");
  for (const plot of [SOUTH_WING, NORTH_WING]) {
    addCourtWall(kit, plot, "west");
    addGablePeak(kit, frameOf(plot, "west"), { base: WALL_TOP, peak: RIDGE, wall: brick, coping: stone });
    addPitchedRoof(kit, { plot, ridge: "x", eaves: WALL_TOP, peak: RIDGE, overhang: EAVES_OUT, material: roof });
  }
  addPitchedRoof(kit, { plot: EAST_WING, ridge: "z", eaves: WALL_TOP, peak: RIDGE, overhang: EAVES_OUT, material: roof });
  addRaisedRears(kit);
  addParapetBlock(kit, { plot: STAIR, foot: FOOT, top: WALL_TOP + 0.4, drop: 0.3, wall: brick, coping: stone });
  addDormerRow(kit, SOUTH_WING, { side: "south", spots: DORMERS.south });
  addDormerRow(kit, NORTH_WING, { side: "north", spots: DORMERS.north });
  addDormerRow(kit, EAST_WING, { side: "east", spots: DORMERS.east });
}

function addCore(kit: Kit): void {
  const grid = { rows: [GROUND_ROW], bay: 3.1, width: 1.5, panes: [2, 2] } as const;
  addWindowedBlock(kit, { outline: CORE_WEST, foot: FOOT, top: 9.7, drop: 0.3, wall: brick, trim: stone, grid, blankEdges: [CORE_WEST.length - 1] });
  addWindowedBlock(kit, { outline: CORE_EAST, foot: FOOT, top: 9.1, drop: 0.45, wall: brick, trim: stone, grid, blankEdges: [0, CORE_EAST.length - 2, CORE_EAST.length - 1] });
  addParapetBlock(kit, { plot: PENTHOUSE, foot: 8, top: 13.4, drop: 0.2, wall: brick, coping: stone });
  addParapetBlock(kit, { plot: REAR_STAIR, foot: 8, top: 22.95, drop: 0.2, wall: brick, coping: stone });
  addParapetBlock(kit, { plot: WEST_AREAWAY, foot: FOOT, top: 2.1, drop: 0.25, wall: brick, coping: "concrete" });
}
