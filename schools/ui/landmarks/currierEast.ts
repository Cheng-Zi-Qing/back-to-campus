import { addSlopedBar } from "../../../src/architecture/balustrade";
import { addBox, frameOf } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import type { LowArch } from "../../../src/architecture/lowArch";
import { facadeFrame } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { EAST_WING, FLOOR, FOOT, MATERIAL } from "./currierPlan";
import { addDressedWall, archAt, spreadBays } from "./currierWall";

const { brick, stone } = MATERIAL;
const [NARROW, WIDE, SINGLE] = [1.15, 2.1, 1.3];
const [FACE, SOUTH_END, NORTH_END] = [EAST_WING.x[1], EAST_WING.z[1], EAST_WING.z[0]];
const SEAMS = [30.7, 37.5] as const;
const DOCK = { floor: 2.1, south: -560.5, north: -571.7, street: 124 } as const;
const HIDDEN = { sill: DOCK.floor, panes: [1, 1], crown: "low", isOpen: true, trim: brick } as const;
const PLATE = { back: -0.34, front: -0.28 } as const;

const zAt = (along: number): number => SOUTH_END - along;
const wallBetween = (from: number, to: number) => facadeFrame({ x: FACE, z: zAt(to) }, { x: FACE, z: zAt(from) });

export function addEastFront(kit: Kit): void {
  const [first, second] = SEAMS;
  const south = spreadBays({ from: 3.6, to: 28.9, count: 9, pitch: 3.16, widths: [NARROW, WIDE] });
  addDressedWall(kit, wallBetween(0, first), { bays: south, arches: south.map(({ x }) => archAt(x)), corners: [] });
  addMiddle(kit);
  const north = spreadBays({ from: 0.4, to: 27.9, count: 9, widths: [NARROW, WIDE] });
  const frame = wallBetween(second, SOUTH_END - NORTH_END);
  const doorAt = north[1]?.x ?? 0;
  const dock: LowArch = { ...HIDDEN, x: 39.8 - second, width: 1.45, springing: 4.35, rise: 0.02 };
  const door: LowArch = { ...archAt(doorAt, 1.5), sill: FLOOR, isOpen: true, trim: brick };
  addDressedWall(kit, frame, { bays: north, arches: [...north.filter(({ x }) => x !== doorAt).map(({ x }) => archAt(x)), door, dock], corners: [] });
  addBox(kit, frame, "slatePanel", { ...PLATE, x: dock.x, bottom: DOCK.floor, top: 4.5, width: 1.6 });
  addBox(kit, frame, "slatePanel", { ...PLATE, x: doorAt, bottom: FLOOR, top: 8.2, width: 1.7 });
  addBox(kit, frame, "curtainGlass", { x: doorAt, bottom: FLOOR + 0.3, top: FLOOR + 2.1, width: 0.75, back: -0.28, front: -0.25 });
}

function addMiddle(kit: Kit): void {
  const [first, second] = SEAMS;
  const frame = wallBetween(first, second);
  const bays = [32.3, 35.8].map((along) => ({ x: along - first, width: SINGLE }));
  const garage: LowArch = { ...HIDDEN, x: 33.9 - first, width: 2.8, springing: 3.75, rise: 0.8 };
  const side: LowArch = { ...HIDDEN, x: 36.5 - first, width: 0.95, springing: 4.25, rise: 0.02 };
  addDressedWall(kit, frame, { bays, arches: [...bays.map(({ x }) => ({ ...archAt(x, 1.5), sill: 6.2 })), garage, side], corners: ["start", "end"] });
  for (const { x, width } of [garage, side]) addBox(kit, frame, "slatePanel", { ...PLATE, x, bottom: DOCK.floor, top: 4.7, width: width + 0.2 });
  addBox(kit, frame, "bronze", { x: garage.x, bottom: DOCK.floor, top: 4.5, width: 0.05, back: -0.28, front: -0.26 });
}

const TIERS = [{ to: 118, top: 5.1 }, { to: 121, top: 4.55 }, { to: DOCK.street, top: 4 }] as const;
const WALL = { thick: 0.35, coping: 0.12, lip: 0.05 } as const;
const STAIR = { count: 9, rise: 0.165, tread: 0.62, wide: 1.3, landing: 1.5 } as const;

export function addLoadingDock(kit: Kit): void {
  for (const z of [DOCK.south, DOCK.north]) {
    TIERS.forEach(({ to, top }, index) => addLowWall(kit, { from: { x: TIERS[index - 1]?.to ?? FACE, z }, to: { x: to, z }, top }));
    addLowWall(kit, { from: { x: DOCK.street - 0.1, z }, to: { x: DOCK.street + 0.75, z }, top: 4.15, thick: 0.75 });
  }
  const lane = { x: [FACE, FACE + STAIR.landing], z: [DOCK.north - WALL.thick / 2 - STAIR.wide, DOCK.north - WALL.thick / 2] } as const;
  const frame = frameOf(lane, "east");
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: DOCK.floor, top: FLOOR, width: frame.width, back: -STAIR.landing, front: 0 });
  for (let step = 1; step < STAIR.count; step++) addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: DOCK.floor, top: FLOOR - step * STAIR.rise, width: frame.width, back: (step - 1) * STAIR.tread, front: step * STAIR.tread });
  const top = { x: lane.x[1], y: FLOOR, z: DOCK.north };
  const foot = { x: lane.x[1] + (STAIR.count - 1) * STAIR.tread, y: FLOOR - (STAIR.count - 1) * STAIR.rise, z: DOCK.north };
  for (const [from, to] of [[{ ...top, x: FACE }, top], [top, foot]] as const) {
    addSlopedBar((geometry, placement) => kit.add("bronze", geometry, placement), { from, to, bottom: 1, top: 1.05, thickness: 0.05 });
  }
}

type LowWall = Readonly<{ from: PlanPoint; to: PlanPoint; top: number; thick?: number }>;

function addLowWall(kit: Kit, { from, to, top, thick = WALL.thick }: LowWall): void {
  const frame = facadeFrame(from, to);
  const x = frame.width / 2;
  addBox(kit, frame, brick, { x, bottom: FOOT / 2, top, width: frame.width, back: -thick / 2, front: thick / 2 });
  addBox(kit, frame, stone, { x, bottom: top, top: top + WALL.coping, width: frame.width, back: -thick / 2 - WALL.lip, front: thick / 2 + WALL.lip });
}

const STREET_EDGES: readonly Readonly<{ path: readonly PlanPoint[]; top: number }>[] = [
  { path: [{ x: 121.3, z: -517.6 }, { x: 123.6, z: -520.5 }, { x: 123.6, z: DOCK.south }], top: 4 },
  { path: [{ x: 114.7, z: -511.3 }, { x: 113.2, z: -512.2 }, { x: 101.5, z: -512.2 }], top: 4.65 },
];

export function addStreetEdge(kit: Kit): void {
  for (const { path, top } of STREET_EDGES) path.slice(1).forEach((to, index) => addLowWall(kit, { from: path[index] ?? to, to, top }));
}
