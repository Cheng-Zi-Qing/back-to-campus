import { addBox, frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { addStepRail } from "../../../src/architecture/stepRail";
import { addBench } from "../../../src/architecture/yardFurniture";
import { acrossOf } from "./stripTower";
import { SITE } from "./wendellJohnsonPlan";

type Walk = Readonly<{ width: number; points: readonly (readonly [x: number, y: number, z: number])[] }>;
const STEPS = { x: [37.1, 39.3], top: 8.1, landing: [-34.6, -29], rise: 0.174, tread: 0.33, count: 8, rest: 1.4 } as const;
const FLIGHT = { drop: STEPS.count * STEPS.rise, run: STEPS.count * STEPS.tread } as const;
const STAIR_X = (STEPS.x[0] + STEPS.x[1]) / 2;
const REST = { z: STEPS.landing[0] - FLIGHT.run, y: STEPS.top - FLIGHT.drop } as const;
const LOWER = REST.z - STEPS.rest;
const DOCK = { x: [2.4, 7.4], z: [2.83, 5.1], top: 7.82, pit: 6.85 } as const;

export const wendellJohnsonSteps: readonly Walk[] = [
  { width: 2.1, points: [[STAIR_X, STEPS.top, STEPS.landing[1]], [STAIR_X, STEPS.top, STEPS.landing[0]], [STAIR_X, REST.y, REST.z], [STAIR_X, REST.y, LOWER], [STAIR_X, REST.y - FLIGHT.drop, LOWER - FLIGHT.run]] },
  { width: 1.2, points: [[6.1, DOCK.top, 2.9], [6.1, DOCK.top, 4.2], [3, DOCK.top, 4.2], [3, DOCK.top, DOCK.z[1]], [3, DOCK.pit, DOCK.z[1] + 1.8]] },
];
export const ENCLOSURE: Plot = { x: [28.6, 33.4], z: [7.2, 15.6] };

export function addWendellJohnsonYard(kit: Kit): void {
  addEastSteps(kit);
  addDock(kit);
  addCurb(kit);
  addEnclosure(kit);
}

function addEastSteps(kit: Kit): void {
  const width = STEPS.x[1] - STEPS.x[0];
  const flight = (top: number, from: number): void => {
    const front = frameOf({ x: STEPS.x, z: [from, from] }, "north");
    for (let step = 0; step < STEPS.count; step++) addBox(kit, front, "concrete", { x: width / 2, bottom: 3.8, top: top - (step + 1) * STEPS.rise, width, back: step * STEPS.tread, front: (step + 1) * STEPS.tread });
    for (const x of [0.06, width - 0.06]) addStepRail(kit, front, { x, floor: top, run: [0, FLIGHT.run], drop: FLIGHT.drop, high: 0.95, material: "steel" });
  };
  const slab = (z: readonly [number, number], top: number): void => {
    const front = frameOf({ x: STEPS.x, z }, "north");
    addBox(kit, front, "concrete", { ...acrossOf(front), bottom: 3.8, top, back: z[0] - z[1], front: 0 });
  };
  slab(STEPS.landing, STEPS.top);
  flight(STEPS.top, STEPS.landing[0]);
  slab([LOWER, REST.z], REST.y);
  flight(REST.y, LOWER);
  addStepRail(kit, frameOf({ x: STEPS.x, z: [REST.z - STEPS.rest, REST.z] }, "north"), { x: 0.06, floor: REST.y, run: [-STEPS.rest, 0], drop: 0, high: 0.95, material: "steel" });
}

const SCREEN = { columns: 5, rows: 8, bottom: 7.2, top: 10.4 } as const;

function addDock(kit: Kit): void {
  const front = frameOf(DOCK, "south");
  addBox(kit, front, "concrete", { ...acrossOf(front), bottom: 5.8, top: DOCK.top, back: DOCK.z[0] - DOCK.z[1], front: 0 });
  const steps = 5;
  for (let step = 0; step < steps; step++) addBox(kit, front, "concrete", { x: 0.6, bottom: 5.8, top: DOCK.top - ((step + 1) * (DOCK.top - DOCK.pit)) / (steps + 1), width: 1.2, back: step * 0.3, front: (step + 1) * 0.3 });
  const screen = frameOf({ x: [2.15, 2.4], z: DOCK.z }, "east");
  addBox(kit, screen, "redBrick", { ...acrossOf(screen), bottom: 5.8, top: SCREEN.top, back: -0.25, front: 0 });
  for (let hole = 0; hole < SCREEN.columns * SCREEN.rows; hole++) {
    const [column, row] = [hole % SCREEN.columns, Math.floor(hole / SCREEN.columns)];
    const bottom = SCREEN.bottom + 0.75 + row * 0.3;
    addBox(kit, screen, "darkRoof", { x: 0.35 + column * 0.4, bottom, top: bottom + 0.1, width: 0.18, back: -0.26, front: 0.01 });
  }
  addBox(kit, front, "maroonSteel", { x: 4.9, bottom: DOCK.top, top: SCREEN.top, width: 0.12, back: -0.3, front: -0.18 });
  const wall: Plot = { x: [7.4, 7.7], z: [DOCK.z[0], 14] };
  const side = frameOf(wall, "south");
  addBox(kit, side, "concrete", { ...acrossOf(side), bottom: 5.8, top: DOCK.top + 0.08, back: wall.z[0] - wall.z[1], front: 0 });
  const rails = frameOf({ x: [7.4, 7.7], z: [DOCK.z[1], DOCK.z[1]] }, "south");
  for (let bay = 0; bay < 4; bay++) addStepRail(kit, rails, { x: 0.15, floor: DOCK.top + 0.08, run: [bay * 2.2, (bay + 1) * 2.2], drop: 0, high: 1, material: "maroonSteel" });
}

function addCurb(kit: Kit): void {
  for (const plot of [{ x: [19.2, 19.5], z: [-19.2, 0] }, { x: [17.6, 20.2], z: [-19.5, -19.2] }] as const satisfies readonly Plot[]) {
    const frame = frameOf(plot, "south");
    addBox(kit, frame, "concrete", { ...acrossOf(frame), bottom: 7.3, top: 8.15, back: plot.z[0] - plot.z[1], front: 0 });
  }
  addBench(kit, { x: -3.6, z: -26.6, ground: 4.25, turn: Math.PI });
}

function addEnclosure(kit: Kit): void {
  for (const side of ["north", "east", "south", "west"] as const) {
    const frame = frameOf(ENCLOSURE, side);
    addBox(kit, frame, "redBrick", { ...acrossOf(frame), bottom: 6, top: 9.7, back: -0.2, front: 0 });
    addBox(kit, frame, "concrete", { ...acrossOf(frame), bottom: 9.7, top: 9.85, back: -0.25, front: 0.05 });
    const columns = Math.floor(frame.width / 0.5) - 1;
    for (let hole = 0; hole < columns * 4; hole++) addBox(kit, frame, "darkRoof", { x: 0.5 + (hole % columns) * 0.5, bottom: 8.2 + Math.floor(hole / columns) * 0.35, top: 8.32 + Math.floor(hole / columns) * 0.35, width: 0.2, back: 0, front: 0.01 });
  }
}

const shrub = (x: number, z: number, height: number) => ({ ...SITE.spotAt({ x, z }), height, crownRadius: height * 0.6, species: "shrub" as const });
export const wendellJohnsonPlants = [
  shrub(-1.6, -35.6, 1.9), shrub(-2, -37.6, 1.7), shrub(-3.6, -35.4, 0.6), shrub(-1.6, -25, 1.9), shrub(-2, -23, 1.8), shrub(-1.8, -20.9, 1.6), shrub(-3.8, -24.4, 0.6),
  shrub(21.5, -2.5, 2.6), shrub(21.8, 0.5, 2.8), shrub(20, -8.5, 2.4),
];
