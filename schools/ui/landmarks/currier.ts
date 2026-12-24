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
import { BAY, CORE, DORMERS, EAST_WING, FOOT, GROUND_ROW, MATERIAL, NORTH_CORNER, NORTH_CORNER_SITE, NORTH_WING, PAVILION, PAVILION_SITE, PENTHOUSE, RIDGE, SOUTH_WING, STAIR, UPPER_ROWS, WALL_TOP } from "./currierPlan";
import { addDormerRow, addDressedWall, archAt, centersAlong } from "./currierWall";
import type { Corner } from "./currierWall";

const { brick, stone, roof } = MATERIAL;
const EAVES_OUT = 0.6;
const BASEMENT_ROW = { sill: 1.6, height: 1.7 } as const;

export const currierWalls: readonly Ring[] = [
  ...[SOUTH_WING, NORTH_WING, EAST_WING, BAY, STAIR].map(ringOf),
  CORE.map(({ x, z }) => [x, z] as const),
  PAVILION_SITE.ringAt(ringOf(PAVILION)),
  NORTH_CORNER_SITE.ringAt(ringOf(NORTH_CORNER)),
];

export function buildCurrier(): readonly ReadonlyMap<FacadeMaterial, BufferGeometry>[] {
  const wings = createMeshKit<FacadeMaterial>();
  addWings(wings);
  addCore(wings);
  const [pavilion, northCorner] = [createMeshKit<FacadeMaterial>(), createMeshKit<FacadeMaterial>()];
  addPavilion(pavilion);
  addNorthCorner(northCorner);
  return [wings.build(), PAVILION_SITE.place(pavilion.build()), NORTH_CORNER_SITE.place(northCorner.build())];
}

function addStreetWall(kit: Kit, frame: FacadeFrame, corners: readonly Corner[]): void {
  const centers = centersAlong(frame.width);
  addDressedWall(kit, frame, { centers, arches: centers.map((x) => archAt(x)), corners });
}

function addCourtWall(kit: Kit, plot: Plot, side: Side): void {
  const frame = frameOf(plot, side);
  const rows = side === "west" && plot !== EAST_WING ? [...UPPER_ROWS, GROUND_ROW, BASEMENT_ROW] : [...UPPER_ROWS, GROUND_ROW];
  addWindowedWall(kit, frame, { foot: FOOT, top: WALL_TOP, wall: brick, trim: stone, windows: gridOf({ rows, bay: 3.1, width: 1.3, panes: [1, 2] }, frame.width) });
}

function addWings(kit: Kit): void {
  const south = SOUTH_WING.z[1];
  addStreetWall(kit, facadeFrame({ x: BAY.x[0], z: south }, { x: SOUTH_WING.x[0], z: south }), ["start"]);
  addStreetWall(kit, frameOf(BAY, "south"), ["start", "end"]);
  addStreetWall(kit, facadeFrame({ x: SOUTH_WING.x[1], z: south }, { x: BAY.x[1], z: south }), []);
  addStreetWall(kit, frameOf(EAST_WING, "east"), []);
  addStreetWall(kit, frameOf(NORTH_WING, "north"), ["end"]);
  addCourtWall(kit, SOUTH_WING, "north");
  addCourtWall(kit, NORTH_WING, "south");
  addCourtWall(kit, EAST_WING, "west");
  for (const plot of [SOUTH_WING, NORTH_WING]) {
    addCourtWall(kit, plot, "west");
    addGablePeak(kit, frameOf(plot, "west"), { base: WALL_TOP, peak: RIDGE, wall: brick, coping: stone });
    addPitchedRoof(kit, { plot, ridge: "x", eaves: WALL_TOP, peak: RIDGE, overhang: EAVES_OUT, material: roof });
  }
  addPitchedRoof(kit, { plot: EAST_WING, ridge: "z", eaves: WALL_TOP, peak: RIDGE, overhang: EAVES_OUT, material: roof });
  addParapetBlock(kit, { plot: STAIR, foot: FOOT, top: WALL_TOP + 0.4, drop: 0.3, wall: brick, coping: stone });
  addDormerRow(kit, SOUTH_WING, { side: "south", spots: DORMERS.south });
  addDormerRow(kit, NORTH_WING, { side: "north", spots: DORMERS.north });
  addDormerRow(kit, EAST_WING, { side: "east", spots: DORMERS.east });
}

function addCore(kit: Kit): void {
  const grid = { rows: [GROUND_ROW], bay: 3.1, width: 1.5, panes: [2, 2] } as const;
  addWindowedBlock(kit, { outline: CORE, foot: FOOT, top: 9.1, drop: 0.45, wall: brick, trim: stone, grid, blankEdges: [CORE.length - 1] });
  addParapetBlock(kit, { plot: PENTHOUSE, foot: 8, top: 13.4, drop: 0.2, wall: brick, coping: stone });
}
