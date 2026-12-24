import type { BufferGeometry } from "three";
import { addQuoins } from "../../../src/architecture/classicalParts";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, cornersOf } from "../../../src/architecture/parapetBlock";
import { sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { edgesOf } from "../../../src/architecture/slabRoof";
import { addFlatTop, addWindowedBlock, addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowGrid, WindowSpot } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";
import { addChemistryPortico } from "./chemistryPortico";

export const CHEMISTRY_ID = 120069935;
const BRICK = "redBrick";
const STONE = "smoothStone";
const FOOT = -15;
export const WING_TOP = 15.3;
const FRONT = { wall: -12.9, pavilion: -12.16, west: -31, north: -367.3, south: -268.8, pavilionNorth: -327.65, pavilionSouth: -308.75 } as const;
const FRONT_WING: readonly PlanPoint[] = [
  { x: FRONT.west, z: FRONT.north }, { x: FRONT.wall, z: FRONT.north }, { x: FRONT.wall, z: FRONT.pavilionNorth }, { x: FRONT.pavilion, z: FRONT.pavilionNorth },
  { x: FRONT.pavilion, z: FRONT.pavilionSouth }, { x: FRONT.wall, z: FRONT.pavilionSouth }, { x: FRONT.wall, z: FRONT.south }, { x: FRONT.west, z: FRONT.south },
];
const EDGE = { north: 0, eastNorth: 1, pavilion: 3, eastSouth: 5, south: 6, west: 7 } as const;
type Corner = "start" | "end";
const QUOINED_CORNERS: ReadonlyMap<number, readonly Corner[]> = new Map([[EDGE.north, ["start", "end"]], [EDGE.eastNorth, ["end"]], [EDGE.eastSouth, ["start"]], [EDGE.south, ["start", "end"]]]);

const FLOORS = { first: { sill: 2.3, height: 2.4 }, second: { sill: 6.65, height: 2.35 }, third: { sill: 11.1, height: 2.1 } } as const;
const PANES = [4, 6] as const;
const WINDOW = { width: 1.45, pitch: 2.72 } as const;
const QUOINS = { bottom: 1.85, top: 13.6, pitch: 0.78, high: 0.48, width: 1.3, out: 0.06, stone: STONE } as const;
const LEVEL = { base: 1.75, string: 9.75, cornice: 13.65 } as const;
const REAR_GRID: WindowGrid = { rows: [FLOORS.third, FLOORS.second, FLOORS.first, { sill: -2.1, height: 2.1 }], bay: 3.1, width: WINDOW.width, panes: [2, 4] };
const ROWS_BELOW = { northWest: [-6.4], street: [-6.4, -10.3] } as const;
const deeper = (sills: readonly number[]): WindowGrid => ({ ...REAR_GRID, rows: [...REAR_GRID.rows, ...sills.map((sill) => ({ sill, height: 2.1 }))] });
const lowered = (grid: WindowGrid, top: number): WindowGrid => ({ ...grid, rows: grid.rows.filter(({ sill, height }) => sill + height < top - 0.6) });

type RearBlock = Readonly<{ plot: Plot; top: number; grid: WindowGrid; blankEdges: readonly number[] }>;
const REAR_BLOCKS: readonly RearBlock[] = [
  { plot: { x: [-56.4, FRONT.west], z: [-341.3, -297] }, top: 15.7, grid: REAR_GRID, blankEdges: [1, 3] },
  { plot: { x: [-51.4, FRONT.west], z: [-297, -289.3] }, top: 10.6, grid: REAR_GRID, blankEdges: [0, 1, 3] },
  { plot: { x: [-71.4, -56.4], z: [-368.1, -329.8] }, top: 15.8, grid: deeper(ROWS_BELOW.street), blankEdges: [] },
  { plot: { x: [-56.4, -51.6], z: [-369.4, -360.7] }, top: 15.8, grid: deeper(ROWS_BELOW.northWest), blankEdges: [3] },
  { plot: { x: [-68.4, -56.4], z: [-329.8, -297] }, top: 14, grid: REAR_GRID, blankEdges: [0, 1] },
  { plot: { x: [-68.5, -51.4], z: [-297, -269.3] }, top: 10.6, grid: deeper(ROWS_BELOW.street), blankEdges: [] },
  { plot: { x: [-89.4, -68.4], z: [-329.9, -295.2] }, top: 1.6, grid: { ...deeper(ROWS_BELOW.street), bay: 4 }, blankEdges: [1] },
];
const ROOFTOP: readonly Readonly<{ plot: Plot; top: number }>[] = [
  { plot: { x: [-47, -32], z: [-330.5, -326] }, top: 20 }, { plot: { x: [-40, -32], z: [-322, -315.5] }, top: 18.6 }, { plot: { x: [-63, -58], z: [-342, -324] }, top: 17.4 },
];

export const chemistryWalls: readonly Ring[] = [FRONT_WING.map(({ x, z }) => [x, z] as const), ...REAR_BLOCKS.map(({ plot }) => ringOf(plot))];

export function buildChemistry(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addFrontWing(kit);
  for (const { plot, top, grid, blankEdges } of REAR_BLOCKS) addWindowedBlock(kit, { outline: cornersOf(plot), foot: FOOT, top, drop: 0.6, wall: BRICK, trim: STONE, grid: lowered(grid, top), blankEdges });
  for (const { plot, top } of ROOFTOP) addParapetBlock(kit, { plot, foot: 13.5, top, drop: 0.2, wall: "paleMetal", coping: "lightMetal" });
  return kit.build();
}

export function bayCenters(length: number): readonly number[] {
  const count = Math.floor((length - 2 * QUOINS.width - WINDOW.width) / WINDOW.pitch) + 1;
  return Array.from({ length: count }, (_, index) => length / 2 + (index - (count - 1) / 2) * WINDOW.pitch);
}

function addFrontWing(kit: Kit): void {
  edgesOf(FRONT_WING).forEach((frame, index) => {
    if (index === EDGE.pavilion) return addChemistryPortico(kit, frame, { foot: FOOT, top: WING_TOP, quoins: QUOINS });
    const corners = QUOINED_CORNERS.get(index);
    if (corners) return addDressedWall(kit, frame, corners);
    const isRear = index === EDGE.west;
    const windows = isRear ? bayCenters(frame.width).flatMap((x) => REAR_GRID.rows.map(({ sill, height }): WindowSpot => ({ opening: { x, bottom: sill, width: WINDOW.width, height }, panes: REAR_GRID.panes }))) : [];
    addWindowedWall(kit, frame, { foot: FOOT, top: WING_TOP, wall: BRICK, trim: STONE, windows });
  });
  const band = (profile: readonly (readonly [out: number, y: number])[]): void => kit.add(STONE, sweepGeometry({ path: FRONT_WING, closed: true, profile: profile.map(([out, y]) => ({ out, y })) }));
  band([[0, LEVEL.string], [0.1, LEVEL.string], [0.1, LEVEL.string + 0.18], [0.2, LEVEL.string + 0.24], [0.2, LEVEL.string + 0.32], [0, LEVEL.string + 0.38]]);
  band([[0, LEVEL.cornice], [0.12, LEVEL.cornice], [0.12, LEVEL.cornice + 0.25], [0.28, LEVEL.cornice + 0.4], [0.5, LEVEL.cornice + 0.52], [0.5, LEVEL.cornice + 0.68], [0, LEVEL.cornice + 0.76]]);
  band([[0, 0.6], [0.09, 0.6], [0.09, LEVEL.base], [0, LEVEL.base + 0.06]]);
  addFlatTop(kit, { outline: FRONT_WING, top: WING_TOP, drop: 0.7, wall: BRICK, trim: STONE });
}

function addDressedWall(kit: Kit, frame: FacadeFrame, corners: readonly Corner[]): void {
  const { first, second, third } = FLOORS;
  const centers = bayCenters(frame.width);
  const windows = centers.flatMap((x) => [first, second, third].map(({ sill, height }): WindowSpot => ({ opening: { x, bottom: sill, width: WINDOW.width, height }, panes: PANES })));
  addWindowedWall(kit, frame, { foot: FOOT, top: WING_TOP, wall: BRICK, trim: STONE, windows });
  const stone = (x: number, [bottom, top]: readonly [number, number], [width, front]: readonly [number, number]): void => addBox(kit, frame, STONE, { x, bottom, top, width, back: -0.02, front });
  const wide = WINDOW.width + 0.5;
  for (const x of centers) {
    stone(x, [third.sill - 0.24, third.sill], [wide, 0.07]);
    stone(x, [second.sill + second.height + 0.1, LEVEL.string], [wide, 0.05]);
    stone(x, [second.sill - 0.14, second.sill], [wide + 0.1, 0.14]);
    stone(x, [5.5, second.sill - 0.14], [wide, 0.05]);
    stone(x, [5.68, 5.92], [WINDOW.width * 0.55, 0.12]);
    stone(x, [5.26, 5.5], [wide + 0.2, 0.24]);
    stone(x, [first.sill + first.height + 0.1, 5.26], [wide, 0.07]);
    stone(x, [first.sill - 0.13, first.sill], [wide + 0.1, 0.14]);
    stone(x, [LEVEL.base, first.sill - 0.13], [wide, 0.05]);
  }
  for (const corner of corners) addQuoins(kit, frame, { ...QUOINS, corner });
}

export const chemistryFront = frameOf({ x: [FRONT.west, FRONT.pavilion], z: [FRONT.pavilionNorth, FRONT.pavilionSouth] }, "east");
