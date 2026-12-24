import { addSlopedBar } from "../../../src/architecture/balustrade";
import { addBox, frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { addGarageEntrance } from "../../../src/architecture/garageEntrance";
import { addPlainWall } from "../../../src/architecture/parapetBlock";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { BASE_WEST, FOOT, LEVEL, PLAIN, SLAB, SOUTH, WALL_SOUTH, WEST } from "./stanleyMuseumPlan";

const LOADING = [
  { panel: [0, 6.7], door: [1.6, 6.2], top: -8.85 },
  { panel: [8.1, 16.6], door: [10.8, 15], top: -9.55 },
] as const;
const DOCK_FLOOR = -13.75;
const BOLLARDS = [0.8, 6.9, 15.9] as const;
export const RAMP_MOUTH = { x: 28.65, width: 8.9, floor: -15.3 } as const;
const DRIVEWAY = { long: 12, kerb: 0.3, top: -13.95 } as const;
const SLIT = { from: 33.9, to: 57.6, deep: 1, post: 4.7, sill: -14, rail: -13.05, wires: 6 } as const;
const STAIR_DOWN = { x: [-246.6, -243.6], z: [346.7, 349], top: -14.1, steps: 7, door: 2.2 } as const;

export function addWestSide(kit: Kit): void {
  const frame = frameOf(BASE_WEST, "west");
  addPlainWall(kit, frame, { bottom: SLAB, top: LEVEL.second, material: PLAIN });
  const mouth = [RAMP_MOUTH.x - RAMP_MOUTH.width / 2, RAMP_MOUTH.x + RAMP_MOUTH.width / 2] as const;
  for (const [from, to] of [[0, mouth[0]], [mouth[1], SLIT.from], [SLIT.to, frame.width]] as const) addBox(kit, frame, "concrete", { x: (from + to) / 2, bottom: FOOT, top: SLAB, width: to - from, back: -SLIT.deep, front: 0 });
  addLoadingDoors(kit, frame);
  addGarageEntrance(kit, frame, { ...RAMP_MOUTH, top: SLAB - 0.32, face: 0.3, stone: "concrete", beamBottom: SLAB - 0.55 });
  for (const edge of [mouth[0] - DRIVEWAY.kerb / 2, mouth[1] + DRIVEWAY.kerb / 2]) addBox(kit, frame, "concrete", { x: edge, bottom: FOOT, top: DRIVEWAY.top, width: DRIVEWAY.kerb, back: 0, front: DRIVEWAY.long });
  addOpenSlit(kit, frame);
  addStairDown(kit);
}

function addLoadingDoors(kit: Kit, frame: FacadeFrame): void {
  for (const { panel, door, top } of LOADING) {
    addBox(kit, frame, "bronze", { x: (panel[0] + panel[1]) / 2, bottom: DOCK_FLOOR - 1, top: LEVEL.second - 0.05, width: panel[1] - panel[0], back: 0, front: 0.12 });
    const [middle, width] = [(door[0] + door[1]) / 2, door[1] - door[0]];
    addBox(kit, frame, "door", { x: middle, bottom: DOCK_FLOOR, top, width, back: 0.12, front: 0.15 });
    for (const edge of door) addBox(kit, frame, "bronze", { x: edge, bottom: DOCK_FLOOR, top: top + 0.12, width: 0.14, back: 0.12, front: 0.24 });
    addBox(kit, frame, "bronze", { x: middle, bottom: top, top: top + 0.14, width, back: 0.12, front: 0.24 });
  }
  for (const x of BOLLARDS) addBox(kit, frame, "goldPanel", { x, bottom: DOCK_FLOOR - 0.6, top: DOCK_FLOOR + 1.1, width: 0.2, back: 1.7, front: 1.9 });
}

function addOpenSlit(kit: Kit, frame: FacadeFrame): void {
  const { from, to, deep, post, sill, rail, wires } = SLIT;
  const [middle, width] = [(from + to) / 2, to - from];
  addBox(kit, frame, "darkRoof", { x: middle, bottom: FOOT, top: SLAB, width, back: -deep - 0.05, front: -deep });
  addBox(kit, frame, "darkRoof", { x: middle, bottom: SLAB - 0.02, top: SLAB, width, back: -deep, front: 0 });
  addBox(kit, frame, "concrete", { x: middle, bottom: FOOT, top: sill, width, back: -0.25, front: 0 });
  for (let x: number = from + 0.25; x < to; x += post) addBox(kit, frame, "concrete", { x, bottom: FOOT, top: SLAB, width: 0.5, back: -0.6, front: -0.1 });
  for (let x: number = from + 1.4; x < to; x += post / 4) addBox(kit, frame, "steel", { x, bottom: sill, top: rail, width: 0.05, back: -0.1, front: -0.05 });
  for (let wire = 1; wire <= wires; wire++) {
    const level = sill + ((rail - sill) * wire) / wires;
    addBox(kit, frame, "steel", { x: middle, bottom: level - (wire === wires ? 0.05 : 0.012), top: level, width, back: -0.09, front: -0.06 });
  }
}

function addStairDown(kit: Kit): void {
  const { x: [outer, inner], z, top, steps, door } = STAIR_DOWN;
  const drop = (top - RAMP_MOUTH.floor) / steps;
  const tread = (inner - outer) / steps;
  for (let step = 0; step < steps; step++) {
    const plot: Plot = { x: [outer + step * tread, WEST], z };
    addBox(kit, frameOf(plot, "west"), "concrete", { x: (z[1] - z[0]) / 2, bottom: FOOT, top: top - (step + 1) * drop, width: z[1] - z[0], back: -tread, front: 0 });
  }
  for (const edge of z) {
    const kerb: Plot = { x: [outer, WEST], z: [edge - 0.12, edge + 0.12] };
    for (const side of ["north", "south", "west"] as const) addPlainWall(kit, frameOf(kerb, side), { bottom: FOOT, top: top + 0.35, material: "concrete" });
    addBox(kit, frameOf(kerb, "south"), "concrete", { x: (WEST - outer) / 2, bottom: top + 0.3, top: top + 0.36, width: WEST - outer, back: -0.24, front: 0 });
    const [from, to] = [{ x: outer, y: top, z: edge }, { x: inner, y: RAMP_MOUTH.floor, z: edge }];
    for (const { x, y } of [from, to]) addBox(kit, frameOf({ x: [x - 0.03, x + 0.03], z: [edge - 0.03, edge + 0.03] }, "south"), "steel", { x: 0.03, bottom: y, top: y + 0.93, width: 0.06, back: -0.06, front: 0 });
    addSlopedBar((geometry, placement) => kit.add("steel", geometry, placement), { from, to, bottom: 0.9, top: 0.95, thickness: 0.05 });
  }
  const bedEnd = frameOf({ x: [WEST, WEST + 1], z: [SOUTH, WALL_SOUTH] }, "west");
  addBox(kit, bedEnd, "darkRoof", { x: (z[1] - SOUTH) / 2, bottom: RAMP_MOUTH.floor, top: RAMP_MOUTH.floor + door, width: z[1] - SOUTH - 0.2, back: 0, front: 0.03 });
}
