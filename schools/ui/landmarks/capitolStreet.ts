import { addBox, addPanedWindow, DEEP, WINDOW_REVEAL } from "../../../src/architecture/facade";
import type { Kit, Plot, WallLook } from "../../../src/architecture/facade";
import { boxBetween, facadeFrame, quadsGeometry, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint } from "../../../src/architecture/parts";
import type { GroundHeight } from "../../../src/world/buildings/massing";

type Span = readonly [from: number, to: number];
type BayBack = "brick" | "flushMetal" | "metal" | "ramp" | "shutter";
type Bay = Readonly<{ span: Span; back: BayBack }>;
export type StreetWall = Readonly<{ start: PlanPoint; bays: readonly Bay[]; bayHead: number; firstWindow: number; windowCount: number; metal: readonly Span[]; metalBottom?: number }>;

const TOP = 8.04;
const TOWER_TOP = 9.8;
const PARAPET = 0.42;
const WINDOW = { spacing: 3.23, width: 1.95, sill: 2.2, height: 2.6 } as const;
const BAY = { depth: 1.45, bottom: -7.5 } as const;
const METAL_BOTTOM = 5.7;
const RIB_SPACING = 0.45;
const LOOK: WallLook = { stone: "brick", frame: "bronze", bay: WINDOW.spacing, windowWidth: WINDOW.width, panes: [3, 1], rows: [] };

const brickBays = (spans: readonly Span[]): readonly Bay[] => spans.map((span) => ({ span, back: "brick" }));

export const STREET_WALLS: readonly StreetWall[] = [
  {
    start: { x: 9.4, z: 304.5 }, bayHead: 0.7, firstWindow: 8.13, windowCount: 10, metal: [[10.3, 28.6]],
    bays: [{ span: [0.9, 9.2], back: "brick" }, { span: [10.1, 19], back: "metal" }, { span: [19.9, 28.7], back: "ramp" }, { span: [29.7, 38.3], back: "shutter" }],
  },
  { start: { x: 9.3, z: 208.7 }, bayHead: 0.5, firstWindow: 0, windowCount: 0, metal: [[0, 8]], metalBottom: 0.5, bays: brickBays([[0.5, 7.5]]) },
  { start: { x: 11, z: 308.5 }, bayHead: 0.7, firstWindow: 1.7, windowCount: 1, metal: [], bays: [{ span: [0.05, 3.9], back: "flushMetal" }] },
  {
    start: { x: 6.9, z: 250.6 }, bayHead: 0.3, firstWindow: 5.29, windowCount: 8, metal: [[1.8, 29.4]],
    bays: brickBays([[0.9, 9.6], [10.7, 19.4], [20.4, 29.1], [30.8, 39.5]]),
  },
];

export function addStreetWall(kit: Kit, frame: FacadeFrame, { bays, bayHead, firstWindow, windowCount, metal, metalBottom = METAL_BOTTOM }: StreetWall): void {
  const windows = Array.from({ length: windowCount }, (_, index): Opening =>
    ({ x: firstWindow + index * WINDOW.spacing, bottom: WINDOW.sill, width: WINDOW.width, height: WINDOW.height }));
  const hollows = bays.map(({ span: [from, to] }): Opening => ({ x: (from + to) / 2, bottom: BAY.bottom, width: to - from, height: bayHead - BAY.bottom }));
  const { width } = frame;
  kit.add("brick", wallGeometry({ width, bottom: DEEP, top: TOP, openings: [...windows, ...hollows], reveal: WINDOW_REVEAL }), frame.matrix);
  const behind = facadeBehind(frame, WINDOW_REVEAL);
  kit.add("brick", wallGeometry({ width, bottom: DEEP, top: bayHead + 0.4, openings: hollows, reveal: BAY.depth - WINDOW_REVEAL }), behind.matrix);
  for (const opening of windows) addPanedWindow(kit, frame, { opening, look: LOOK, hasBlind: false });
  for (const { span, back } of bays) addBayBack(kit, frame, { span, back, head: bayHead });
  addWallTop(kit, frame, metal, metalBottom);
}

const facadeBehind = (frame: FacadeFrame, depth: number): FacadeFrame => {
  const matrix = frame.matrix.clone();
  const { elements } = frame.matrix;
  matrix.setPosition(elements[12] - elements[8] * depth, elements[13], elements[14] - elements[10] * depth);
  return { matrix, width: frame.width };
};

function addWallTop(kit: Kit, frame: FacadeFrame, metal: readonly Span[], metalBottom: number): void {
  for (const span of metal) addRibbedMetal(kit, frame, { span, bottom: metalBottom, top: TOP + 0.02, front: 0.1 });
  const edges = [0, ...metal.flat(), frame.width];
  for (let index = 0; index < edges.length; index += 2) {
    const [from, to] = [edges[index] ?? 0, edges[index + 1] ?? 0];
    if (to - from < 1) continue;
    const box = { x: (from + to) / 2, width: to - from, back: -0.4 } as const;
    addBox(kit, frame, "brick", { ...box, bottom: TOP, top: TOP + PARAPET, front: 0 });
    addBox(kit, frame, "bronze", { ...box, bottom: TOP + PARAPET, top: TOP + PARAPET + 0.12, front: 0.07 });
  }
}

type Ribbed = Readonly<{ span: Span; bottom: number; top: number; front: number }>;

function addRibbedMetal(kit: Kit, frame: FacadeFrame, { span: [from, to], bottom, top, front }: Ribbed): void {
  addBox(kit, frame, "metalPanel", { x: (from + to) / 2, bottom, top, width: to - from, back: front - 0.1, front });
  for (let x = from + RIB_SPACING / 2; x < to; x += RIB_SPACING) addBox(kit, frame, "bronze", { x, bottom, top, width: 0.035, back: front, front: front + 0.05 });
}

type BayInput = Readonly<{ span: Span; back: BayBack; head: number }>;

function addBayBack(kit: Kit, frame: FacadeFrame, { span, back, head }: BayInput): void {
  const [from, to] = span;
  const bay = { x: (from + to) / 2, width: to - from } as const;
  addBox(kit, frame, "precast", { ...bay, bottom: head - 0.06, top: head, back: -BAY.depth, front: -0.02 });
  if (back === "brick") addBox(kit, frame, "brick", { ...bay, bottom: BAY.bottom, top: head, back: -BAY.depth - 0.1, front: -BAY.depth });
  if (back === "metal" || back === "shutter") addRibbedMetal(kit, frame, { span, bottom: BAY.bottom, top: head, front: -BAY.depth });
  if (back === "flushMetal") addRibbedMetal(kit, frame, { span, bottom: BAY.bottom, top: head, front: -0.1 });
  if (back === "shutter") addShutter(kit, frame, span);
  if (back === "ramp") addRamp(kit, frame, { span, head });
}

const SHUTTER_FLOOR = -5.75;

function addShutter(kit: Kit, frame: FacadeFrame, [from, to]: Span): void {
  const front = -BAY.depth;
  addBox(kit, frame, "steel", { x: from + 2.9, bottom: SHUTTER_FLOOR, top: SHUTTER_FLOOR + 2.4, width: 3.4, back: front, front: front + 0.12 });
  for (let level = 0.15; level < 2.4; level += 0.15) addBox(kit, frame, "fin", { x: from + 2.9, bottom: SHUTTER_FLOOR + level, top: SHUTTER_FLOOR + level + 0.02, width: 3.4, back: front + 0.12, front: front + 0.14 });
  addBox(kit, frame, "bronze", { x: from + 5.5, bottom: SHUTTER_FLOOR, top: SHUTTER_FLOOR + 2.2, width: 1.1, back: front, front: front + 0.12 });
  for (let level = -0.9; level < 0.4; level += 0.14) addBox(kit, frame, "bronze", { x: from + 1.9, bottom: level, top: level + 0.07, width: 3.4, back: front, front: front + 0.14 });
  addBox(kit, frame, "agedStone", { x: to - 0.7, bottom: SHUTTER_FLOOR - 0.3, top: SHUTTER_FLOOR + 1.1, width: 0.2, back: 0.1, front: 0.3 });
}

const RAMP_DEPTH = 9;

function addRamp(kit: Kit, frame: FacadeFrame, { span, head }: Readonly<{ span: Span; head: number }>): void {
  const [from, to] = span;
  const bay = { x: (from + to) / 2, width: to - from } as const;
  addRibbedMetal(kit, frame, { span, bottom: head - 1.6, top: head, front: -BAY.depth });
  addBox(kit, frame, "concrete", { ...bay, bottom: BAY.bottom, top: head, back: -RAMP_DEPTH - 0.1, front: -RAMP_DEPTH });
  addBox(kit, frame, "concrete", { ...bay, bottom: head - 1.6, top: head - 1.5, back: -RAMP_DEPTH, front: -BAY.depth });
  for (const x of [from, to]) addBox(kit, frame, "concrete", { x, bottom: BAY.bottom, top: head, width: 0.1, back: -RAMP_DEPTH, front: -BAY.depth });
}

export function addStairTower(kit: Kit): void {
  const frame = facadeFrame({ x: 10, z: 250.6 }, { x: 6.9, z: 250.6 });
  addRibbedMetal(kit, frame, { span: [-0.05, frame.width], bottom: DEEP, top: TOWER_TOP + 0.1, front: 0.1 });
}

const POST = { half: 0.13, height: 0.85 } as const;
const POSTS: readonly Plot[] = [251.8, 254.2, 256.6, 259, 261.4, 263.8, 266.2].map((z) => ({ x: [3.2 - POST.half, 3.2 + POST.half], z: [z - POST.half, z + POST.half] }));
const LAMPS: readonly PlanPoint[] = ([[4.4, 255.6], [4.8, 256.6], [4.4, 262.4], [4.8, 263.4]] as const).map(([x, z]) => ({ x, z }));
const CABINETS: readonly Plot[] = [{ x: [6.6, 8.2], z: [267.2, 268.6] }, { x: [6.4, 8.4], z: [269.6, 272] }, { x: [6.8, 8], z: [272.8, 273.9] }];
export const streetObstacles: readonly Plot[] = [...POSTS, ...CABINETS];

const PLAZA: Plot = { x: [2.6, 10.2], z: [250.8, 266.6] };
const PLAZA_LIFT = 0.09;
const PAVED: readonly Plot[] = [
  PLAZA, { x: [5, 9.6], z: [143, 200.8] }, { x: [4.6, 9.6], z: [200.8, 250.8] }, { x: [2.6, 11.6], z: [266.6, 285] }, { x: [2.6, 19], z: [285, 294.4] }, { x: [2.6, 11.6], z: [294.4, 312] },
];

export function addStreetFurniture(kit: Kit, groundAt: GroundHeight): void {
  for (const plot of PAVED) addPaving(kit, plot, groundAt);
  for (const { x, z } of POSTS) {
    const ground = groundAt(x[0], z[0]);
    kit.add("concrete", boxBetween([x[0], ground - 0.4, z[0]], [x[1], ground + POST.height, z[1]]));
  }
  for (const { x, z } of CABINETS) kit.add("cabinet", boxBetween([x[0], groundAt(x[0], z[1]) - 0.5, z[0]], [x[1], groundAt(x[0], z[0]) + 1.7, z[1]]));
  addBoulders(kit, groundAt);
  for (const lamp of LAMPS) addTwinLamp(kit, lamp, groundAt(lamp.x, lamp.z));
}

const PAVING_CELL = 1.2;

function addPaving(kit: Kit, { x: [west, east], z: [north, south] }: Plot, groundAt: GroundHeight): void {
  const [columns, rows] = [Math.ceil((east - west) / PAVING_CELL), Math.ceil((south - north) / PAVING_CELL)];
  const at = (column: number, row: number): readonly [number, number, number] => {
    const [x, z] = [west + ((east - west) * column) / columns, north + ((south - north) * row) / rows];
    return [x, groundAt(x, z) + PLAZA_LIFT, z];
  };
  kit.add("concrete", quadsGeometry(Array.from({ length: columns * rows }, (_, index) => {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    return [at(column, row), at(column, row + 1), at(column + 1, row + 1), at(column + 1, row)] as const;
  })));
}

const LAMP_HEIGHT = 4.2;

function addTwinLamp(kit: Kit, { x, z }: PlanPoint, ground: number): void {
  const top = ground + LAMP_HEIGHT;
  kit.add("bronze", boxBetween([x - 0.06, ground - 0.3, z - 0.06], [x + 0.06, top, z + 0.06]));
  kit.add("bronze", boxBetween([x - 0.5, top - 0.3, z - 0.03], [x + 0.5, top - 0.24, z + 0.03]));
  for (const side of [-0.5, 0.5]) {
    kit.add("bronze", boxBetween([x + side - 0.2, top - 0.35, z - 0.2], [x + side + 0.2, top + 0.05, z + 0.2]));
    kit.add("interior", boxBetween([x + side - 0.15, top - 0.38, z - 0.15], [x + side + 0.15, top - 0.35, z + 0.15]));
  }
}

const BOULDER_SPACING = 0.75;

function addBoulders(kit: Kit, groundAt: GroundHeight): void {
  for (let x = 3; x < 9.5; x += BOULDER_SPACING) {
    const size = 0.34 + 0.12 * Math.abs(Math.sin(x * 7.3));
    const z = PLAZA.z[1] + 0.15 * Math.sin(x * 4.1);
    kit.add("concrete", boxBetween([x - size, groundAt(x, z + 0.6) - 0.3, z - size * 0.7], [x + size, groundAt(x, z - 0.8) + 0.02 + size * 0.2, z + size * 0.7]));
  }
}
