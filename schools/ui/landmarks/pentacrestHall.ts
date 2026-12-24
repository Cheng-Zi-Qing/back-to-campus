import { BoxGeometry, CylinderGeometry } from "three";
import type { BufferGeometry } from "three";
import { createMeshKit } from "../../../src/architecture/meshKit";
import type { MeshKit } from "../../../src/architecture/meshKit";
import { boxBetween, facadeFrame, flutedShaft, placedIn, quadsGeometry, sweepGeometry, turned, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint } from "../../../src/architecture/parts";
import { requirePresent } from "../../../src/invariant";
import { longEdges } from "../../../src/world/rings";
import type { Ring } from "../../../src/world/rings";
import { addDoorLeaves, addEntrance, addGrille, addSmallPediment, sideOf } from "./hallEntrances";
import type { Entrance, HallMaterial, HallSide } from "./hallEntrances";

type Kit = MeshKit<HallMaterial>;
type WindowRow = Readonly<{ sill: number; height: number }>;
export type HallStyle = Readonly<{
  baseTop: number;
  orderTop: number;
  corniceTop: number;
  baseRows: readonly WindowRow[];
  orderRows: readonly WindowRow[];
  atticRow: WindowRow;
  bay: number;
  windowWidth: number;
  pier: Readonly<{ long: number; short: number }>;
  columnsOn: readonly HallSide[];
  centerColumns: number;
}>;
export type Portico = Readonly<{ x: number; z: number; width: number; depth: number }>;
type HallSpec = Readonly<{ ring: Ring; top: number; groundAt: (x: number, z: number) => number; style: HallStyle; portico: Portico | null; entrances: readonly Entrance[] }>;

export const WEST_HALL: HallStyle = {
  baseTop: 1.72, orderTop: 10.25, corniceTop: 12.05,
  baseRows: [{ sill: -4.05, height: 1.6 }, { sill: -1.12, height: 2.2 }],
  orderRows: [{ sill: 2.68, height: 2.7 }, { sill: 7.05, height: 2.6 }],
  atticRow: { sill: 12.45, height: 1.95 },
  bay: 4.2, windowWidth: 2.25, pier: { long: 2.4, short: 4.2 }, columnsOn: ["north", "south", "west"], centerColumns: Number.POSITIVE_INFINITY,
};
export const EAST_HALL: HallStyle = {
  baseTop: 2.4, orderTop: 11.2, corniceTop: 12.7, bay: 3.9, windowWidth: 1.75, pier: { long: 1.5, short: 1.5 }, columnsOn: ["north", "south"], centerColumns: 4,
  baseRows: [{ sill: -0.05, height: 1.7 }],
  orderRows: [{ sill: 3.8, height: 2.4 }, { sill: 8.2, height: 2.3 }],
  atticRow: { sill: 13.6, height: 1.7 },
};
const LONG_SIDE = 25;
const SHORT_SIDE = 11;
const FRAMED_TOP = 4.85;
const NARROW_EDGE = 3.2;
const LOWEST_WINDOW = 0.9;
const REVEAL = 0.45;
const FOUNDATION_BOTTOM = -6;
const PARAPET_TOP = 0.3;
const SILL_CLEARANCE = 0.25;

export function buildPentacrestHall({ ring, top, groundAt, style, portico, entrances }: HallSpec): ReadonlyMap<HallMaterial, BufferGeometry> {
  const kit = createMeshKit<HallMaterial>();
  const corners = longEdges(ring);
  corners.forEach((end, index) => {
    const start = requirePresent(corners.at(index - 1), "hall corner");
    addFacade(kit, facadeFrame(start, end), { top, style, groundAt, entrances });
  });
  addTrim(kit, corners, { top, style });
  if (portico !== null) addPortico(kit, portico, { style, ground: groundAt(portico.x + portico.depth + 2, portico.z) });
  return kit.build();
}

type FacadeSpec = Pick<HallSpec, "top" | "style" | "groundAt" | "entrances">;

function addFacade(kit: Kit, frame: FacadeFrame, { top, style, groundAt, entrances }: FacadeSpec): void {
  const { width } = frame;
  const bays = bayCenters(width, style);
  const step = (bays[1] ?? width) - (bays[0] ?? 0);
  const side = sideOf(frame);
  const own = width > LONG_SIDE || side === "north" || side === "south" ? entrances.filter((entrance) => entrance.side === side && Math.max(...entrance.bays) < bays.length) : [];
  const doorBays = own.flatMap(({ bays: indexes }) => indexes.map((index) => bays[index] ?? 0));
  const isBeside = (x: number, reach: number): boolean => doorBays.some((door) => Math.abs(door - x) < reach);
  const windowWidth = Math.min(style.windowWidth, width - 0.8);
  const openingsOf = ({ sill, height }: WindowRow): Opening[] =>
    windowWidth < 0.7 ? [] : bays.map((x) => ({ x, bottom: sill, width: windowWidth, height }));
  const groundBy = (x: number): number => {
    const spot = placedIn(frame, x, 0, 1.2).elements;
    return groundAt(spot[12], spot[14]);
  };
  const aboveGround = (opening: Opening): Opening[] => {
    const bottom = Math.max(opening.bottom, groundBy(opening.x) + SILL_CLEARANCE);
    const height = opening.bottom + opening.height - bottom;
    return height < LOWEST_WINDOW ? [] : [{ ...opening, bottom, height }];
  };
  const blockedReach = own.some(({ kind }) => kind !== "framed") ? step * 1.6 : step * 0.6;
  const base = style.baseRows.flatMap(openingsOf).filter(({ x }) => !isBeside(x, blockedReach)).flatMap(aboveGround);
  const grilled = own.filter(({ hasGrille }) => hasGrille).flatMap(({ bays: indexes }) => indexes.map((index) => bays[index] ?? 0));
  const lintelTop = (x: number): number => (own.some(({ kind }) => kind === "framed") && isBeside(x, 0.1) ? groundBy(x) + FRAMED_TOP : 0);
  const orderWindows = style.orderRows.flatMap(openingsOf)
    .filter(({ x }) => !grilled.some((door) => Math.abs(door - x) < 0.1))
    .flatMap((opening) => {
      const bottom = Math.max(opening.bottom, lintelTop(opening.x));
      return [{ ...opening, bottom, height: opening.bottom + opening.height - bottom }];
    });
  const upper = [...orderWindows, ...openingsOf(style.atticRow)];
  kit.add("rusticated", wallGeometry({ width, bottom: FOUNDATION_BOTTOM, top: style.baseTop, openings: base, reveal: REVEAL }), frame.matrix);
  kit.add("smoothStone", wallGeometry({ width, bottom: style.baseTop, top: top + PARAPET_TOP, openings: upper, reveal: REVEAL }), frame.matrix);
  for (const opening of [...base, ...upper]) addWindow(kit, frame, opening);
  if (width >= NARROW_EDGE) addOrder(kit, frame, bays, style);
  for (const { bays: indexes, kind } of own) for (const index of indexes) {
    const x = bays[index] ?? 0;
    addEntrance(kit, frame, kind, { x, ground: groundBy(x), beltTop: style.baseTop, bay: step });
  }
  for (const x of grilled) addGrille(kit, frame, { x, bottom: groundBy(x) + FRAMED_TOP, top: style.orderTop - 0.75, width: 1.7 });
}

function bayCenters(width: number, { bay, pier }: HallStyle): number[] {
  if (width < NARROW_EDGE) return [width / 2];
  const usable = Math.max(width - 2 * (width > LONG_SIDE ? pier.long : pier.short), 2);
  const count = Math.max(1, Math.round(usable / bay));
  return Array.from({ length: count }, (_, index) => width / 2 + (index - (count - 1) / 2) * (usable / count));
}

function addWindow(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening): void {
  const at = (dx: number, y: number, z: number) => placedIn(frame, x + dx, y, z);
  const middle = bottom + height / 2;
  kit.add("glass", new BoxGeometry(width, height, 0.02), at(0, middle, -REVEAL + 0.03));
  kit.add("blind", new BoxGeometry(width, height * 0.36, 0.01), at(0, bottom + height * 0.82, -REVEAL + 0.045));
  for (const dx of [-width / 2 + 0.05, 0, width / 2 - 0.05]) kit.add("sash", new BoxGeometry(0.1, height, 0.1), at(dx, middle, -REVEAL + 0.07));
  for (const y of [bottom + 0.05, middle, bottom + height - 0.05]) kit.add("sash", new BoxGeometry(width, 0.09, 0.1), at(0, y, -REVEAL + 0.07));
  kit.add("smoothStone", new BoxGeometry(width + 0.36, 0.17, 0.32), at(0, bottom - 0.085, 0));
}

function addOrder(kit: Kit, frame: FacadeFrame, bays: readonly number[], style: HallStyle): void {
  const height = style.orderTop - style.baseTop;
  const hasColumns = style.columnsOn.includes(sideOf(frame)) && frame.width > SHORT_SIDE;
  const step = (bays[1] ?? frame.width) - (bays[0] ?? 0);
  const inner = bays.slice(1).map((x) => x - step / 2);
  const isFramedByColumns = hasColumns && frame.width <= LONG_SIDE && !Number.isFinite(style.centerColumns);
  const between = isFramedByColumns ? [(bays[0] ?? 0) - step / 2, ...inner, (bays.at(-1) ?? 0) + step / 2] : inner;
  for (const x of between) {
    const isCentral = Math.abs(x - frame.width / 2) < (style.centerColumns / 2) * step;
    if (hasColumns && isCentral) addAttachedColumn(kit, frame, x, style);
    else if (!Number.isFinite(style.centerColumns)) addIonicPilaster(kit, frame, x, style);
  }
  for (const x of [0.62, frame.width - 0.62]) addPilaster(kit, frame, { x, width: 1.15, bottom: style.baseTop, height });
}

type PilasterSpec = Readonly<{ x: number; width: number; bottom: number; height: number }>;

function addPilaster(kit: Kit, frame: FacadeFrame, { x, width, bottom, height }: PilasterSpec): void {
  kit.add("smoothStone", new BoxGeometry(width, height, 0.3), placedIn(frame, x, bottom + height / 2, 0));
  kit.add("smoothStone", new BoxGeometry(width + 0.18, 0.35, 0.42), placedIn(frame, x, bottom + 0.175, 0));
  kit.add("smoothStone", new BoxGeometry(width + 0.2, 0.4, 0.46), placedIn(frame, x, bottom + height - 0.2, 0));
}

function addIonicPilaster(kit: Kit, frame: FacadeFrame, x: number, style: HallStyle): void {
  addPilaster(kit, frame, { x, width: 0.95, bottom: style.baseTop, height: style.orderTop - style.baseTop });
  addIonicCapital(kit, (dx, y, z) => placedIn(frame, x + dx, style.orderTop + y, z - 0.12), 0.46);
}

function addAttachedColumn(kit: Kit, frame: FacadeFrame, x: number, style: HallStyle): void {
  const height = style.orderTop - style.baseTop;
  kit.add("smoothStone", turned([[0.56, 0], [0.56, 0.16], [0.6, 0.24], [0.5, 0.36], [0.47, 0.44], [0.4, height - 0.5], [0.46, height - 0.44]], 20), placedIn(frame, x, style.baseTop, 0.22));
  addIonicCapital(kit, (dx, y, z) => placedIn(frame, x + dx, style.baseTop + height + y, 0.22 + z), 0.46);
}

function addIonicCapital(kit: Kit, at: (dx: number, y: number, z: number) => ReturnType<typeof placedIn>, radius: number): void {
  kit.add("smoothStone", new BoxGeometry(radius * 2.4, 0.13, radius * 2.2), at(0, -0.065, 0));
  for (const side of [-1, 1]) {
    kit.add("smoothStone", new CylinderGeometry(0.21, 0.21, radius * 2.1, 14).rotateX(Math.PI / 2), at(side * radius * 1.02, -0.32, 0));
  }
  kit.add("smoothStone", new BoxGeometry(radius * 2, 0.2, radius * 1.95), at(0, -0.22, 0));
}

function addTrim(kit: Kit, corners: readonly PlanPoint[], { top, style }: Pick<HallSpec, "top" | "style">): void {
  const bands = [
    [{ out: 0, y: style.baseTop - 0.3 }, { out: 0.24, y: style.baseTop - 0.24 }, { out: 0.24, y: style.baseTop }, { out: 0, y: style.baseTop + 0.05 }],
    [
      { out: 0, y: style.orderTop }, { out: 0.26, y: style.orderTop }, { out: 0.26, y: style.orderTop + 0.4 }, { out: 0.32, y: style.orderTop + 0.42 },
      { out: 0.24, y: style.orderTop + 0.5 }, { out: 0.24, y: style.corniceTop - 0.65 }, { out: 0.42, y: style.corniceTop - 0.5 }, { out: 0.8, y: style.corniceTop - 0.42 },
      { out: 0.86, y: style.corniceTop - 0.12 }, { out: 0.92, y: style.corniceTop }, { out: 0, y: style.corniceTop + 0.12 },
    ],
    [{ out: 0, y: top - 0.55 }, { out: 0.3, y: top - 0.42 }, { out: 0.34, y: top - 0.2 }, { out: 0.1, y: top - 0.15 }, { out: 0.1, y: top + PARAPET_TOP }, { out: -0.5, y: top + PARAPET_TOP }, { out: -0.5, y: top - 0.6 }],
  ];
  for (const profile of bands) kit.add("smoothStone", sweepGeometry({ path: corners, closed: true, profile }));
}

const PORTICO_FLOOR = 1.7;
const PEDIMENT_RISE = 2.3;
const STEP_COUNT = 13;
const STEP_TREAD = 0.36;

function addPortico(kit: Kit, { x, z, width, depth }: Portico, { style, ground }: Readonly<{ style: HallStyle; ground: number }>): void {
  const [front, half, columnX] = [x + depth, width / 2, x + depth - 0.75];
  kit.add("smoothStone", boxBetween([x - 1, FOUNDATION_BOTTOM, z - half], [front, PORTICO_FLOOR, z + half]));
  for (let step = 0; step < STEP_COUNT; step++) {
    const y = PORTICO_FLOOR - ((PORTICO_FLOOR - ground) * (step + 1)) / STEP_COUNT;
    kit.add("smoothStone", boxBetween([front, ground - 1, z - half + 0.9], [front + (step + 1) * STEP_TREAD, y, z + half - 0.9]));
  }
  for (const side of [-1, 1]) {
    const cheek = z + side * (half - 0.45);
    kit.add("smoothStone", boxBetween([front - 0.1, ground - 1, cheek - 0.45], [front + 2.4, PORTICO_FLOOR, cheek + 0.45]));
  }
  const height = style.orderTop - PORTICO_FLOOR;
  for (const column of [-1.5, -0.5, 0.5, 1.5]) {
    const columnZ = z + (column * (width - 1.5)) / 3;
    const frame = facadeFrame({ x: columnX, z: columnZ - 1 }, { x: columnX, z: columnZ + 1 });
    kit.add("smoothStone", new BoxGeometry(1.35, 0.3, 1.35), placedIn(frame, 1, PORTICO_FLOOR + 0.15, 0));
    kit.add("smoothStone", flutedShaft({ height: height - 0.75, bottomRadius: 0.5, topRadius: 0.42, flutes: 20 }), placedIn(frame, 1, PORTICO_FLOOR + 0.3, 0));
    addIonicCapital(kit, (dx, y, dz) => placedIn(frame, 1 + dx, style.orderTop + y, dz), 0.5);
  }
  kit.add("smoothStone", boxBetween([x - 1, style.orderTop, z - half], [front, style.corniceTop - 0.35, z + half]));
  kit.add("smoothStone", boxBetween([x - 1, style.corniceTop - 0.35, z - half - 0.45], [front + 0.45, style.corniceTop, z + half + 0.45]));
  const [base, apex, edge] = [style.corniceTop, style.corniceTop + PEDIMENT_RISE, half + 0.45];
  const slope = (lift: number, out: number) =>
    [
      [[front + out, base + lift, z + edge], [front + out, apex + lift, z], [x - 1, apex + lift, z], [x - 1, base + lift, z + edge]],
      [[front + out, apex + lift, z], [front + out, base + lift, z - edge], [x - 1, base + lift, z - edge], [x - 1, apex + lift, z]],
    ] as const;
  kit.add("smoothStone", quadsGeometry([
    ...slope(0.38, 0.5),
    [[front, base, z + edge], [front, base, z - edge], [front, apex, z], [front, apex, z]],
    [[front + 0.5, base, z + edge], [front + 0.5, base, z + edge - 0.9], [front + 0.5, apex, z], [front + 0.5, apex + 0.38, z]],
    [[front + 0.5, base, z - edge + 0.9], [front + 0.5, base, z - edge], [front + 0.5, apex + 0.38, z], [front + 0.5, apex, z]],
  ]));
  const wall = facadeFrame({ x, z: z - 2 }, { x, z: z + 2 });
  addDoorLeaves(kit, wall, { x: 2, bottom: PORTICO_FLOOR, width: 2.2, height: 3.6, transom: 0.9, back: 0.06 });
  for (const side of [-1, 1]) kit.add("smoothStone", new BoxGeometry(0.36, 3.7, 0.34), placedIn(wall, 2 + side * 1.28, PORTICO_FLOOR + 1.85, 0.17));
  kit.add("smoothStone", new BoxGeometry(3.3, 0.34, 0.42), placedIn(wall, 2, PORTICO_FLOOR + 3.85, 0.21));
  addSmallPediment(kit, wall, { x: 2, base: PORTICO_FLOOR + 4.02, half: 1.75, rise: 0.62, out: 0.5 });
}
