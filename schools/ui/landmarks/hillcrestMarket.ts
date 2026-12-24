import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { MARKET, MARKET_FOOT } from "./hillcrestPlan";

const BRICK: FacadeMaterial = "redBrick";
const STONE: FacadeMaterial = "precast";
const BASE: FacadeMaterial = "limestonePanel";
const GREEN: FacadeMaterial = "verdigrisSteel";
const PIER: FacadeMaterial = "zincPanel";
const BASE_TOP = -7.9;
const ROOF = { wing: 2.35, tier: 6.7, hall: 10.2, crown: 13.9, bridge: 9 } as const;
const UPPER = { bottom: -2.5, top: 0.5 } as const;
const LOWER = { bottom: -6.5, top: -3.7 } as const;
const TIER_BAND = { bottom: 3.1, top: 5.4 } as const;

const VOLUMES: readonly Readonly<{ plot: Plot; top: number; foot: number }>[] = [
  { plot: MARKET.hall, top: ROOF.hall, foot: MARKET_FOOT },
  { plot: MARKET.hallRear, top: ROOF.hall, foot: 1 },
  { plot: MARKET.northTier, top: ROOF.tier, foot: 1 },
  { plot: MARKET.southTier, top: ROOF.tier, foot: 1 },
  { plot: MARKET.westTier, top: ROOF.tier, foot: -3 },
  { plot: MARKET.crown, top: ROOF.crown, foot: 5 },
  { plot: MARKET.northWest, top: ROOF.wing, foot: -6 },
  { plot: MARKET.southWest, top: ROOF.wing, foot: -6 },
  { plot: MARKET.northWing, top: ROOF.wing, foot: MARKET_FOOT },
  { plot: MARKET.southWing, top: ROOF.wing, foot: MARKET_FOOT },
];

export function addMarket(kit: Kit): void {
  for (const { plot, top, foot } of VOLUMES) addParapetBlock(kit, { plot, foot, top, drop: 0.7, wall: BRICK, coping: STONE });
  addHallFront(kit, frameOf(MARKET.hall, "east"));
  for (const side of ["south", "north"] as const) addHallReturn(kit, side);
  addSouthWing(kit);
  addNorthWing(kit);
  addTierBands(kit);
  addBridge(kit);
}

const onBase = (frame: FacadeFrame): FacadeFrame => ({ ...frame, matrix: placedIn(frame, 0, 0, 0.12) });

function addBase(kit: Kit, frame: FacadeFrame, { from = 0, to = frame.width }: Readonly<{ from?: number; to?: number }> = {}): void {
  const [x, width] = [(from + to) / 2, to - from];
  addBox(kit, frame, BASE, { x, bottom: MARKET_FOOT, top: BASE_TOP - 0.25, width, back: 0, front: 0.1 });
  addBox(kit, frame, STONE, { x, bottom: BASE_TOP - 0.25, top: BASE_TOP, width: width + 0.1, back: 0, front: 0.18 });
}

const TOWER = { wide: 3.65, returns: 2.6, bottom: -7.7, top: 9.35 } as const;
const GLASS_ROWS = 9;
const FRAME = { left: 5.2, right: 23.7, bottom: -6.9, top: 9.45, wide: 0.42, front: 0.3 } as const;
const HALL_BAYS = 7;
const LOUVRE = { left: 5.9, right: 22.9, bottom: -11, top: -8.35 } as const;

function addTowerGlass(kit: Kit, frame: FacadeFrame, left: number, right: number): void {
  addCurtain(kit, frame, { left, right, bottom: TOWER.bottom, top: TOWER.top, columns: Math.round((right - left) / 1.25), rows: GLASS_ROWS, frameMaterial: GREEN });
}

function addHallFront(kit: Kit, frame: FacadeFrame): void {
  addBase(kit, frame);
  addTowerGlass(kit, frame, 0, TOWER.wide);
  addTowerGlass(kit, frame, frame.width - TOWER.wide, frame.width);
  const { left, right, bottom, top, wide, front } = FRAME;
  const pitch = (right - left - wide) / HALL_BAYS;
  for (let bay = 0; bay <= HALL_BAYS; bay++) {
    const x = left + wide / 2 + bay * pitch;
    addBox(kit, frame, STONE, { x, bottom, top, width: wide, back: 0, front });
    if (bay < HALL_BAYS) addCurtain(kit, frame, { left: x + wide / 2, right: x + pitch - wide / 2, bottom: bottom + wide, top: top - wide, columns: 2, rows: GLASS_ROWS - 1, frameMaterial: GREEN });
  }
  for (const [low, high] of [[bottom - 0.1, bottom + wide], [top - wide, top]] as const) addBox(kit, frame, STONE, { x: (left + right) / 2, bottom: low, top: high, width: right - left, back: 0, front: front + 0.03 });
  addLouvre(kit, frame, LOUVRE);
}

type Louvre = Readonly<{ left: number; right: number; bottom: number; top: number }>;
const SLAT = { pitch: 0.24, high: 0.09 } as const;

function addLouvre(kit: Kit, frame: FacadeFrame, { left, right, bottom, top }: Louvre): void {
  const [x, width] = [(left + right) / 2, right - left];
  addBox(kit, frame, "darkRoof", { x, bottom, top, width, back: 0.1, front: 0.13 });
  for (let level = bottom; level < top; level += SLAT.pitch) addBox(kit, frame, STONE, { x, bottom: level, top: level + SLAT.high, width, back: 0.13, front: 0.2 });
}

function addHallReturn(kit: Kit, side: "north" | "south"): void {
  const frame = frameOf(MARKET.hall, side);
  const isSouth = side === "south";
  addBase(kit, frame);
  addTowerGlass(kit, frame, isSouth ? frame.width - TOWER.returns : 0, isSouth ? frame.width : TOWER.returns);
  const x = isSouth ? frame.width - 1.75 : 1.75;
  addBox(kit, frame, STONE, { x, bottom: MARKET_FOOT, top: -9.3, width: 2.7, back: 0.1, front: 0.3 });
  addGlassDoors(kit, onBase(frame), { x, floor: DOCK_FLOOR, frameMaterial: GREEN });
}

const DOCK_FLOOR = -12.55;
type Ribbon = Readonly<{ left: number; right: number; bottom: number; top: number; bays: number }>;
const PIER_WIDE = 0.55;

function addRibbon(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, bays }: Ribbon): void {
  const pitch = (right - left) / bays;
  for (let bay = 0; bay < bays; bay++) {
    const from = left + bay * pitch;
    addBox(kit, frame, PIER, { x: from + PIER_WIDE / 2, bottom, top, width: PIER_WIDE, back: 0, front: 0.12 });
    addCurtain(kit, frame, { left: from + PIER_WIDE, right: from + pitch, bottom, top, columns: 2, rows: 2, frameMaterial: GREEN });
  }
  for (const [low, high] of [[bottom - 0.16, bottom], [top, top + 0.16]] as const) addBox(kit, frame, STONE, { x: (left + right) / 2, bottom: low, top: high, width: right - left, back: 0, front: 0.16 });
}

function addWingRibbons(kit: Kit, plot: Plot, sides: Readonly<Partial<Record<Side, readonly [left: number, right: number]>>>): void {
  for (const [side, [left, right]] of Object.entries(sides) as readonly (readonly [Side, readonly [number, number]])[]) {
    const bays = Math.max(1, Math.round((right - left) / 2.75));
    for (const row of [UPPER, LOWER]) addRibbon(kit, frameOf(plot, side), { left, right, ...row, bays });
  }
}

const TRUCK_DOORS = [{ from: 1.3, to: 4.6, open: 0 }, { from: 5.1, to: 8.3, open: 0 }, { from: 8.8, to: 12, open: 0 }, { from: 12.7, to: 15.8, open: 1 }] as const;
const TRUCK_DOOR_TOP = -8.5;

function addSouthWing(kit: Kit): void {
  const east = frameOf(MARKET.southWing, "east");
  addWingRibbons(kit, MARKET.southWing, { east: [0.2, 22.4], south: [11, 19.4] });
  const jambs = [0, ...TRUCK_DOORS.flatMap(({ from, to }) => [from, to]), east.width];
  for (let index = 0; index < jambs.length; index += 2) addBase(kit, east, { from: jambs[index] ?? 0, to: jambs[index + 1] ?? east.width });
  addBox(kit, east, STONE, { x: east.width / 2, bottom: TRUCK_DOOR_TOP, top: BASE_TOP, width: east.width, back: 0, front: 0.12 });
  for (const { from, to, open } of TRUCK_DOORS) addTruckDoor(kit, east, { from, to, isOpen: open === 1 });
  addBox(kit, east, "door", { x: 17.4, bottom: DOCK_FLOOR, top: DOCK_FLOOR + 2.4, width: 1.1, back: 0.1, front: 0.15 });
  addBox(kit, east, "curtainGlass", { x: 21.3, bottom: -9.6, top: -8.85, width: 0.7, back: 0.1, front: 0.14 });
  addBase(kit, frameOf(MARKET.southWing, "south"));
}

function addTruckDoor(kit: Kit, frame: FacadeFrame, { from, to, isOpen }: Readonly<{ from: number; to: number; isOpen: boolean }>): void {
  const [x, width] = [(from + to) / 2, to - from];
  addBox(kit, frame, isOpen ? "darkRoof" : "paleMetal", { x, bottom: DOCK_FLOOR, top: TRUCK_DOOR_TOP, width, back: 0, front: 0.03 });
  if (!isOpen) for (let level = DOCK_FLOOR + 0.55; level < TRUCK_DOOR_TOP; level += 0.55) addBox(kit, frame, PIER, { x, bottom: level, top: level + 0.03, width, back: 0.03, front: 0.04 });
  for (const edge of [from, to]) addBox(kit, frame, "sandPanel", { x: edge, bottom: DOCK_FLOOR, top: DOCK_FLOOR + 1.35, width: 0.2, back: 0.5, front: 0.7 });
}

function addNorthWing(kit: Kit): void {
  const east = frameOf(MARKET.northWing, "east");
  addWingRibbons(kit, MARKET.northWing, { east: [0.5, 22.8], north: [0.2, 16.7] });
  addBase(kit, east);
  addBase(kit, frameOf(MARKET.northWing, "north"));
  addLouvre(kit, east, { left: 3.9, right: 12.5, bottom: -11.1, top: -8.5 });
  for (const x of [14.8, 17.5]) addCurtain(kit, onBase(east), { left: x - 0.6, right: x + 0.6, bottom: -11, top: -9.3, columns: 1, rows: 2, frameMaterial: GREEN });
}

function addTierBands(kit: Kit): void {
  const bands: readonly Readonly<{ plot: Plot; side: Side; bays: number }>[] = [
    { plot: MARKET.northTier, side: "north", bays: 5 }, { plot: MARKET.southTier, side: "south", bays: 5 }, { plot: MARKET.southTier, side: "east", bays: 2 },
  ];
  for (const { plot, side, bays } of bands) {
    const frame = frameOf(plot, side);
    addRibbon(kit, frame, { left: 0.3, right: frame.width - 0.3, ...TIER_BAND, bays });
  }
}

const COURT_FLOOR = 1.65;

function addBridge(kit: Kit): void {
  addParapetBlock(kit, { plot: MARKET.bridge, foot: -3, top: ROOF.bridge, drop: 0.35, wall: BRICK, coping: STONE });
  for (const side of ["north", "south"] as const) {
    const frame = frameOf(MARKET.bridge, side);
    const span = { left: 0.5, right: frame.width - 0.5 };
    addCurtain(kit, frame, { ...span, bottom: 5.6, top: 7.9, columns: 3, rows: 2, frameMaterial: GREEN });
    addCurtain(kit, frame, { ...span, bottom: COURT_FLOOR, top: 4.5, columns: 4, rows: 2, frameMaterial: GREEN });
    addGlassDoors(kit, frame, { x: side === "north" ? span.right - 1.1 : span.left + 1.1, floor: COURT_FLOOR, frameMaterial: GREEN });
  }
}
