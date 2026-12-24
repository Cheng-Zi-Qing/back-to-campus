import type { BufferGeometry } from "three";
import { addPlane } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { quadsGeometry, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const CAMBUS_ID = 180646502;
const NORTH: Plot = { x: [-188.2, -149.2], z: [697, 736.7] };
const STORE: Plot = { x: [-168.6, -150.8], z: [691.5, 697.1] };
const SOUTH: Plot = { x: [-190.5, -151.4], z: [735.4, 755] };
const EAST_GATE: Plot = { x: [-151.5, -149.3], z: [736.7, 755.2] };
const WEST_GATE: Plot = { x: [-192.4, -190.4], z: [736.7, 755.2] };
const LEVEL = { foot: -16.4, parapet: -9.15, roof: -9.6, head: -11.15, ridge: -5.55, eaves: -8.65, gate: -9.2 } as const;
const FLOOR = { east: -14.86, west: -15.6 } as const;
const PANEL: FacadeMaterial = "bronzePanel";
const BLOCK: FacadeMaterial = "sandPanel";
const STEEL: FacadeMaterial = "door";
const SHELL = 0.4;

const shellOf = ({ x: [west, east], z: [north, south] }: Plot, sides: readonly Side[]): readonly Ring[] => {
  const strips: Readonly<Record<Side, Plot>> = {
    north: { x: [west, east], z: [north, north + SHELL] },
    south: { x: [west, east], z: [south - SHELL, south] },
    east: { x: [east - SHELL, east], z: [north, south] },
    west: { x: [west, west + SHELL], z: [north, south] },
  };
  return sides.map((side) => ringOf(strips[side]));
};
const pierOf = (x: number, z: number): Ring => ringOf({ x: [x - 0.35, x + 0.35], z: [z - 0.35, z + 0.35] });

const OFFICE = { from: 13.3, door: 14.5, to: 19.9 } as const;
const EAST_POSTS = [5.2, 8.9, 24, 30.2, 36.6, 38.6] as const;
const GATE_BAYS = { east: [{ from: 2, to: 9.7 }, { from: 10.3, to: 17.2 }], west: [{ from: 1.4, to: 8.8 }, { from: 9.6, to: 16.2 }] } as const;

export const cambusWalls: readonly Ring[] = [
  ringOf(STORE), ...shellOf(NORTH, ["north", "west"]), ...shellOf(SOUTH, ["south"]),
  ringOf({ x: [-153, NORTH.x[1]], z: [NORTH.z[1] - OFFICE.to, NORTH.z[1] - OFFICE.from] }),
  ...EAST_POSTS.map((along) => pierOf(NORTH.x[1] - 0.3, NORTH.z[1] - along)),
  ...[1, 10, 17.9].map((along) => pierOf(-150.4, EAST_GATE.z[1] - along)),
  ...[0.7, 9.2, 17.4].map((along) => pierOf(-191.4, WEST_GATE.z[0] + along)),
];

export function buildCambus(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addNorthGarage(kit);
  addSouthGarage(kit);
  addGate(kit, EAST_GATE, "east");
  addGate(kit, WEST_GATE, "west");
  addInside(kit);
  addBollards(kit);
  return kit.build();
}

function addNorthGarage(kit: Kit): void {
  addPlane(kit, { outline: cornersOf(NORTH), height: LEVEL.roof, material: "roof", facing: "up" });
  addPlane(kit, { outline: cornersOf(NORTH), height: LEVEL.head + 0.35, material: "darkRoof", facing: "down" });
  for (const side of ["north", "east", "south", "west"] as const) {
    const frame = frameOf(NORTH, side);
    addBox(kit, frame, PANEL, { x: frame.width / 2, bottom: side === "east" ? LEVEL.head : LEVEL.head - 0.02, top: LEVEL.parapet, width: frame.width, back: -SHELL, front: 0 });
  }
  addEastBays(kit, frameOf(NORTH, "east"));
  const north = frameOf(NORTH, "north");
  addBox(kit, north, "brownBrick", { x: north.width / 2, bottom: LEVEL.foot, top: LEVEL.head, width: north.width, back: -SHELL, front: -0.05 });
  addWestDoors(kit, frameOf(NORTH, "west"));
  addParapetBlock(kit, { plot: STORE, foot: LEVEL.foot, top: LEVEL.parapet - 0.25, drop: 0.3, wall: "brownBrick", coping: PANEL });
}

function addEastBays(kit: Kit, frame: FacadeFrame): void {
  for (const x of EAST_POSTS) addBox(kit, frame, STEEL, { x, bottom: LEVEL.foot, top: LEVEL.head, width: 0.42, back: -0.5, front: -0.06 });
  const { from, door, to } = OFFICE;
  addBox(kit, frame, "charcoalTile", { x: (door + to) / 2, bottom: LEVEL.foot, top: LEVEL.head, width: to - door, back: -3.8, front: -0.06 });
  addBox(kit, frame, "steel", { x: (from + door) / 2, bottom: LEVEL.foot, top: LEVEL.head, width: door - from, back: -3.8, front: -0.1 });
  addBox(kit, frame, STEEL, { x: (from + door) / 2, bottom: FLOOR.east, top: FLOOR.east + 2.3, width: 0.98, back: -0.1, front: -0.05 });
  addCurtain(kit, frame, { left: 15.3, right: 16.5, bottom: -13.4, top: -12.2, columns: 1, rows: 1 });
  for (let level = -10.45; level < -9.85; level += 0.12) addBox(kit, frame, "darkRoof", { x: 15.9, bottom: level, top: level + 0.06, width: 1.2, back: 0, front: 0.04 });
}

const WEST_DOORS = [{ x: 5, width: 4 }, { x: 13, width: 4 }, { x: 21, width: 4 }, { x: 31, width: 4 }] as const;

function addWestDoors(kit: Kit, frame: FacadeFrame): void {
  addBox(kit, frame, BLOCK, { x: frame.width / 2, bottom: LEVEL.foot, top: LEVEL.head, width: frame.width, back: -SHELL, front: -0.05 });
  for (const { x, width } of WEST_DOORS) {
    addBox(kit, frame, "paleMetal", { x, bottom: LEVEL.foot, top: LEVEL.head - 0.3, width, back: -0.05, front: 0 });
    for (let level: number = FLOOR.west; level < LEVEL.head - 0.4; level += 0.6) addBox(kit, frame, "lightMetal", { x, bottom: level, top: level + 0.04, width, back: 0, front: 0.02 });
  }
}

const SOUTH_BAYS = 10;
const GLAZING = { left: 1.1, right: 37.4, bottom: -14.3, top: -11.35 } as const;

function addSouthGarage(kit: Kit): void {
  const { x: [west, east], z: [north, south] } = SOUTH;
  const { ridge, eaves, parapet, foot } = LEVEL;
  const roofAt = ({ z }: PlanPoint): number => ridge + ((eaves - ridge) * (z - north)) / (south - north);
  addPlane(kit, { outline: cornersOf({ x: [west - 0.15, east + 0.15], z: [north - 0.1, south + 0.25] }), height: (spot) => roofAt(spot) + 0.12, material: "slatePanel", facing: "up" });
  addPlane(kit, { outline: cornersOf(SOUTH), height: (spot) => roofAt(spot) - 0.2, material: "darkRoof", facing: "down" });
  const cheek = (x: number) => [[x, parapet - 2, south], [x, parapet - 2, north], [x, ridge + 0.12, north], [x, eaves + 0.12, south]] as const;
  kit.add(PANEL, quadsGeometry([cheek(east), cheek(west)]));
  addPlainWall(kit, frameOf(SOUTH, "north"), { bottom: LEVEL.head, top: ridge + 0.12, material: PANEL });
  const frame = frameOf(SOUTH, "south");
  addBox(kit, frame, PANEL, { x: frame.width / 2, bottom: GLAZING.top, top: eaves + 0.1, width: frame.width, back: -0.3, front: 0.05 });
  addBox(kit, frame, "paleMetal", { x: frame.width / 2, bottom: foot, top: GLAZING.bottom, width: frame.width, back: -0.3, front: 0.02 });
  const pitch = (GLAZING.right - GLAZING.left) / SOUTH_BAYS;
  for (let bay = 0; bay <= SOUTH_BAYS; bay++) {
    const x = GLAZING.left + bay * pitch;
    addBox(kit, frame, STEEL, { x, bottom: GLAZING.bottom, top: GLAZING.top, width: 0.42, back: -0.3, front: 0 });
    if (bay < SOUTH_BAYS) addCurtain(kit, frame, { left: x + 0.21, right: x + pitch - 0.21, bottom: GLAZING.bottom, top: GLAZING.top, columns: 4, rows: 4, glass: "clearGlass", frameMaterial: STEEL });
  }
  for (const [from, to] of [[0, GLAZING.left - 0.21], [GLAZING.right + 0.21, frame.width]] as const) addBox(kit, frame, BLOCK, { x: (from + to) / 2, bottom: GLAZING.bottom, top: GLAZING.top, width: to - from, back: -0.3, front: 0.02 });
}

function addGate(kit: Kit, plot: Plot, side: "east" | "west"): void {
  const { foot, gate, head } = LEVEL;
  const openings: readonly Opening[] = GATE_BAYS[side].map(({ from, to }) => ({ x: (from + to) / 2, bottom: foot, width: to - from, height: head - foot }));
  const frame = frameOf(plot, side);
  const deep = plot.x[1] - plot.x[0];
  kit.add(BLOCK, wallGeometry({ width: frame.width, bottom: foot, top: gate, openings, reveal: deep }), frame.matrix);
  for (const end of ["north", "south"] as const) addPlainWall(kit, frameOf(plot, end), { bottom: foot, top: gate, material: BLOCK });
  addPlane(kit, { outline: cornersOf(plot), height: gate, material: "castStone", facing: "up" });
  addBox(kit, frame, BLOCK, { x: frame.width / 2, bottom: head + 0.35, top: head + 0.6, width: frame.width, back: 0, front: 0.08 });
}

function addInside(kit: Kit): void {
  for (const x of [-180, -170, -160]) for (const z of [707, 717, 727, 736]) {
    addBox(kit, frameOf({ x: [x - 0.2, x + 0.2], z: [z - 0.2, z + 0.2] }, "east"), STEEL, { x: 0.2, bottom: LEVEL.foot, top: LEVEL.head + 0.3, width: 0.4, back: -0.4, front: 0 });
  }
  for (const x of [-182, -174, -166, -158]) for (const z of [702, 712, 722, 732]) {
    addBox(kit, frameOf({ x: [x - 2, x + 2], z: [z - 0.15, z + 0.15] }, "south"), "frostedGlass", { x: 2, bottom: LEVEL.head + 0.2, top: LEVEL.head + 0.3, width: 4, back: -0.3, front: 0 });
  }
}

const BOLLARDS = { north: [4.6, 9.1, 13.6, 19.9, 24.6, 31, 37.4], south: [1.3, 9.9, 17.6] } as const;

function addBollards(kit: Kit): void {
  for (const [frame, spots] of [[frameOf(NORTH, "east"), BOLLARDS.north], [frameOf(EAST_GATE, "east"), BOLLARDS.south]] as const) {
    for (const x of spots) addBox(kit, frame, "signalYellow", { x, bottom: LEVEL.foot, top: FLOOR.east + 1.25, width: 0.22, back: 0.9, front: 1.12 });
  }
}
