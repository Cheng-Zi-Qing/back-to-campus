import type { BufferGeometry } from "three";
import { addBox, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, WindowRow } from "../../../src/architecture/facade";
import { addFireEscape } from "../../../src/architecture/fireEscape";
import type { LowArch } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import { addEndBay, addGothicPorch, addPlainDoor, addPorchArch, addPortal, endsOf } from "./hillcrestDoors";
import { addMarket } from "./hillcrestMarket";
import { addHillcrestSign } from "./hillcrestSign";
import { addHillcrestStairs } from "./hillcrestStairs";
import { BOILER_ROOM, EAST_ANNEX, HALL_FOOT, LINK, NORTH_ANNEX, NORTH_HEAD, NORTH_WING, PORCH, SOUTH_END, SOUTH_WING, STEM_LOWER, STEM_MIDDLE, STEM_NORTH, STEM_SOUTH, TOP, TOWER, WEST_WING } from "./hillcrestPlan";
import { addHallMass, baysOf, BRICK, ROW, STONE, windowsOf, WING_ROWS } from "./hillcrestWall";
import type { Bay, HallMass } from "./hillcrestWall";

const COURT_BELT = 6.55;
const STREET_BELT = 3.9;
const MIDDLE_ROWS = [ROW.fifth, ...WING_ROWS] as const;
const FOUR_ROWS = [...WING_ROWS, ROW.first] as const;
const FIVE_ROWS = [ROW.fifth, ...FOUR_ROWS] as const;
const TOWER_ROWS = [ROW.sixth, ...MIDDLE_ROWS] as const;
const BASEMENT_LIGHT: WindowRow = { sill: 4.95, height: 0.75 };
const NORTH_LOW: WindowRow = { sill: 4.1, height: 1.35 };

const singles = (first: number, count: number, pitch: number): readonly Bay[] => baysOf("single", first, count, pitch);
const pairs = (first: number, count: number, pitch: number): readonly Bay[] => baysOf("pair", first, count, pitch);
const lowOf = (bays: readonly Bay[], row: WindowRow): readonly WindowSpot[] => bays.flatMap((bay) => windowsOf(bay, row));
const roundLight = (x: number): LowArch => ({ x, width: 1.5, sill: 2.7, springing: 4.35, rise: 0.75, panes: [2, 2], crown: "round" });
const hoodedLight = (x: number): LowArch => ({ x, width: 2.5, sill: 2.6, springing: 4.5, rise: 0.55, panes: [3, 2] });

const NORTH_STREET_BAYS = pairs(9.5, 8, 3.6);
const NORTH_COURT_BAYS = [...pairs(1.9, 6, 3.6), ...pairs(27, 2, 3.7)];
const SOUTH_FRONT_BAYS = [...pairs(6.6, 10, 3.44), ...pairs(41, 1, 0), ...pairs(48.2, 9, 3.46)];
const SOUTH_COURT_BAYS = pairs(46, 8, 3.75);
const ENTRY = { x: 6.55, width: 3.7, floor: 4.75, top: 9.15, door: { width: 1.9, springing: 7.1, rise: 0.55 }, out: 0.35, leaf: "red" } as const;
const SOUTH_ENTRY = { x: 2.2, width: 3.5, floor: 4.7, top: 8.6, door: { width: 1.9, springing: 7, rise: 0.55 }, out: 0.4, leaf: "red" } as const;
const TOWER_ENTRY = { x: 2.2, width: 3.6, floor: 4.3, top: 8.3, door: { width: 2.1, springing: 6.7, rise: 0.6 }, out: 0.5, leaf: "glass" } as const;
const PORTAL_AT = 44.6;
const [NORTH_STAIR, STEM_STAIR] = [23.4, 11.7];

const MASSES: readonly HallMass[] = [
  { outline: NORTH_WING, top: TOP.wing, walls: {
    0: { bays: [...baysOf("stone", 3, 1), ...NORTH_STREET_BAYS, ...baysOf("stone", 5.9, 0)], lower: { belt: COURT_BELT, windows: NORTH_STREET_BAYS.flatMap(({ x }) => [-0.7, 0.7].flatMap((aside) => windowsOf({ x: x + aside, kind: "single" }, NORTH_LOW))).map(({ opening, panes }) => ({ opening: { ...opening, width: 0.75 }, panes })) } },
    2: { bays: [...NORTH_COURT_BAYS, { x: NORTH_STAIR, kind: "single" }], lower: { belt: COURT_BELT, windows: [] } },
    3: {},
  } },
  { outline: NORTH_HEAD, top: TOP.middle, walls: {
    1: { bays: [2, 3.6, 5.9, 7.5, 9.8, 11.4].map((x): Bay => ({ x, kind: "single" })), rows: [ROW.fifth, ROW.fourth, ROW.third] },
    5: { bays: [2.1, 3.6, 5.8, 7.3, 9.3, 10.5].map((x): Bay => ({ x, kind: "single" })), rows: MIDDLE_ROWS, lower: { belt: COURT_BELT } },
  } },
  { outline: PORCH, top: TOP.annex, openWalls: [4, 5], walls: { 2: { bays: baysOf("triple", 2.3, 1), rows: [{ sill: 5.7, height: 1.8 }] }, 6: { bays: pairs(2.6, 1, 0), rows: [{ sill: 5.9, height: 1.6 }, { sill: 2.6, height: 1.5 }] } } },
  { outline: NORTH_ANNEX, top: TOP.low, walls: { 0: { bays: singles(1.5, 1, 0), rows: [ROW.ground] }, 1: { bays: singles(2.8, 1, 0), rows: [ROW.ground] } } },
  { outline: EAST_ANNEX, top: TOP.low, walls: {} },
  { outline: STEM_NORTH, top: TOP.wing, walls: {
    1: { bays: [...pairs(1.9, 1, 0), ...baysOf("stone", 5.2, 1), ...pairs(8.6, 6, 3.5), ...baysOf("stone", 29.6, 1)], lower: { belt: COURT_BELT, arches: [{ ...roundLight(1.9), width: 0.9, rise: 0.02 }, ...Array.from({ length: 6 }, (_, index) => roundLight(8.6 + index * 3.5))] } },
    3: { bays: [...pairs(6.3, 2, 3.45), { x: STEM_STAIR + 4.1, kind: "single" }, ...pairs(19.1, 4, 3.4)], lower: { belt: COURT_BELT, windows: lowOf(singles(6.3, 2, 3.45), BASEMENT_LIGHT) } },
  } },
  { outline: STEM_MIDDLE, top: TOP.middle, walls: {
    1: { bays: pairs(1.8, 5, 3.35), rows: MIDDLE_ROWS, lower: { belt: COURT_BELT, arches: [1.8, 5.15, 8.5, 11.85, 15.2].map(hoodedLight) } },
    3: { bays: pairs(1.8, 5, 3.35), rows: FIVE_ROWS },
  } },
  { outline: TOWER, top: TOP.tower, walls: {
    1: { bays: singles(2, 1, 0), rows: TOWER_ROWS },
    2: { bays: [...singles(1.4, 2, 1.5), ...singles(10.6, 2, 1.5)], rows: TOWER_ROWS },
    3: { bays: singles(1.65, 1, 0), rows: TOWER_ROWS },
    5: { bays: singles(2.25, 1, 0), rows: TOWER_ROWS.slice(0, 4) },
    7: { bays: singles(2.2, 1, 0), rows: TOWER_ROWS },
  } },
  { outline: WEST_WING, top: TOP.wing, walls: {
    0: { bays: pairs(3.4, 5, 4.2), rows: WING_ROWS },
    2: { bays: pairs(4.4, 5, 4), lower: { belt: COURT_BELT, windows: lowOf(singles(4.4, 5, 4), BASEMENT_LIGHT) } },
  } },
  { outline: STEM_LOWER, top: TOP.middle, walls: {
    1: { bays: pairs(1.9, 4, 3.7), rows: FIVE_ROWS },
    3: { bays: pairs(2.6, 4, 3.6), rows: MIDDLE_ROWS, lower: { belt: COURT_BELT, windows: lowOf(singles(2.6, 4, 3.6), BASEMENT_LIGHT) } },
  } },
  { outline: STEM_SOUTH, top: TOP.wing, walls: {
    1: { bays: [...pairs(6.6, 1, 0), ...baysOf("stone", 10.2, 1), ...pairs(13.8, 6, 3.6)], rows: FOUR_ROWS },
    4: { rows: WING_ROWS.slice(0, 2), bays: singles(1.5, 2, 1.4) },
    5: { bays: [...pairs(2.4, 4, 3.7), ...singles(16.4, 1, 0), ...pairs(19.4, 1, 0), ...singles(22.6, 1, 0)], lower: { belt: COURT_BELT, windows: lowOf(singles(2.4, 5, 3.7), BASEMENT_LIGHT) } },
  } },
  { outline: SOUTH_WING, top: TOP.wing, walls: {
    0: { bays: [...pairs(2.4, 5, 5.4), ...singles(5.1, 5, 5.4), ...SOUTH_COURT_BAYS], rows: WING_ROWS, lower: { belt: COURT_BELT, windows: [...lowOf([...pairs(2.4, 5, 5.4), ...singles(5.1, 5, 5.4)], { sill: 4.15, height: 1.6 }), ...lowOf(SOUTH_COURT_BAYS, BASEMENT_LIGHT)] } },
    2: { bays: [...singles(2.2, 1, 0), ...SOUTH_FRONT_BAYS], rows: FOUR_ROWS, lower: { belt: STREET_BELT, windows: lowOf(SOUTH_FRONT_BAYS, ROW.ground), stoneFrom: 39.3, stoneTo: 49.9 } },
  } },
  { outline: SOUTH_END, top: TOP.end, walls: {
    0: { bays: singles(3.3, 1, 0), rows: [{ sill: 9.1, height: 1.6 }, { sill: 6.45, height: 1.6 }], lower: { belt: 6, windows: windowsOf({ x: 3.3, kind: "triple" }, { sill: 2.8, height: 2.5 }) } },
    1: { bays: baysOf("triple", 6.7, 1), rows: [{ sill: 9.1, height: 1.6 }, { sill: 6.95, height: 1.1 }] },
    2: { bays: singles(3.3, 1, 0), rows: [{ sill: 9.1, height: 1.6 }, { sill: 6.45, height: 1.6 }] },
  } },
  { outline: LINK, top: TOP.end, walls: {} },
];

const PLANAR: ReadonlySet<FacadeMaterial> = new Set(["redBrick"]);

export function buildHillcrest(): readonly ReadonlyMap<FacadeMaterial, BufferGeometry>[] {
  const halls = createMeshKit<FacadeMaterial>(PLANAR);
  for (const mass of MASSES) addHallMass(halls, mass);
  addDoors(halls);
  addRoofHouses(halls);
  addFireEscape(halls, endsOf(WEST_WING, 3), { from: 3.2, to: 8.6, deep: 1.5, foot: 3.8, floors: [6.55, 9.2, 11.8], steel: "verdigrisSteel", door: "slatePanel" });
  const market = createMeshKit<FacadeMaterial>(PLANAR);
  addMarket(market);
  const grounds = createMeshKit<FacadeMaterial>(PLANAR);
  addHillcrestStairs(grounds);
  addHillcrestSign(grounds);
  return [halls.build(), market.build(), grounds.build()];
}

function addDoors(kit: Kit): void {
  addPortal(kit, endsOf(NORTH_HEAD, 5), ENTRY);
  addPortal(kit, endsOf(STEM_SOUTH, 4), SOUTH_ENTRY);
  addPortal(kit, endsOf(TOWER, 5), TOWER_ENTRY);
  addPlainDoor(kit, endsOf(NORTH_WING, 2), { x: NORTH_STAIR, floor: 4.8 });
  addPlainDoor(kit, endsOf(STEM_NORTH, 3), { x: STEM_STAIR + 4.1, floor: 4.7 });
  addPortal(kit, endsOf(SOUTH_WING, 2), { x: 2.2, width: 2.6, floor: 1.1, top: 4.35, door: { width: 1.3, springing: 3.1, rise: 0.35 }, out: 0.3, leaf: "red" });
  addGothicPorch(kit, endsOf(SOUTH_WING, 2), PORTAL_AT, TOP.wing);
  addEndBay(kit, endsOf(SOUTH_END, 1), 6.7);
  addPorchArch(kit, endsOf(PORCH, 4), { width: 2.7, springing: 3.6, rise: 0.75, hasDoor: true });
  addPorchArch(kit, endsOf(PORCH, 5), { width: 1.6, springing: 3.6, rise: 0.6, hasDoor: false });
}

const TOWER_FANS: readonly Plot[] = [{ x: [-564, -562.4], z: [220, 222.2] }, { x: [-557.4, -556.2], z: [229.4, 230.6] }];

function addRoofHouses(kit: Kit): void {
  const house = (x: readonly [number, number], z: readonly [number, number], top: number, foot = 14) => addParapetBlock(kit, { plot: { x, z }, foot, top, drop: 0.35, wall: BRICK, coping: STONE });
  house([-590, -583], [157, 162.15], TOP.middle);
  house([-566.65, -559.6], [180, 183.8], 17.9);
  house([-566.2, -558.6], [272.5, 277.4], 17.8);
  house([-570.5, -566.6], [281, 285], 18.8);
  house([-557.2, -554.6], [201, 215.6], 20.6, 17);
  addParapetBlock(kit, { plot: BOILER_ROOM, foot: HALL_FOOT, top: 6.35, drop: 0.2, wall: BRICK, coping: STONE });
  for (const plot of TOWER_FANS) for (const side of ["north", "east", "south", "west"] as const) {
    const frame = frameOf(plot, side);
    addBox(kit, frame, "lightMetal", { x: frame.width / 2, bottom: TOP.tower - 0.6, top: TOP.tower + 0.5, width: frame.width, back: -0.5, front: 0 });
  }
  const well = endsOf(TOWER, 7);
  addBox(kit, well, "steel", { x: well.width / 2, bottom: TOP.tower, top: TOP.tower + 0.05, width: 0.6, back: -0.3, front: 0 });
}
