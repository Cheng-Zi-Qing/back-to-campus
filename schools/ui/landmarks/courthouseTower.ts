import { addBox, frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot, Side } from "../../../src/architecture/facade";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addCone, addDisc, addGablePeak, addRidgeRoof, addStoneWall } from "../../../src/architecture/romanesque";

const HALF = 3.95;
const LEVELS = { foot: 13, slits: 21.4, balcony: 26.9, rail: 28.1, lintel: 30, eaves: 30.4, peak: 36, turret: 31.3, cap: 33, pole: 42 } as const;
const TURRET = { radius: 0.85, inset: 3.75 } as const;
const LOGGIA = [{ x: 1.95, width: 1.1 }, { x: HALF, width: 1.7 }, { x: 5.95, width: 1.1 }] as const;
const POSTS = [2.8, 5.1] as const;
const SIDES: readonly Side[] = ["north", "east", "south", "west"];
const DORMER = { half: 1.15, base: 32, peak: 34.4, depth: 3 } as const;

export function addCourthouseTower(kit: Kit, { x, z }: PlanPoint): void {
  const plot: Plot = { x: [x - HALF, x + HALF], z: [z - HALF, z + HALF] };
  for (const side of SIDES) {
    addTowerFace(kit, frameOf(plot, side));
    addDormer(kit, { x, z }, side);
  }
  for (const [east, south] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) addTurret(kit, { x: x + east * TURRET.inset, z: z + south * TURRET.inset });
  const corner = (east: number, south: number): PlanPoint => ({ x: x + east * (HALF + 0.15), z: z + south * (HALF + 0.15) });
  addRidgeRoof(kit, { corners: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], ridge: [{ x, z }, { x, z }], eaves: LEVELS.eaves, peak: LEVELS.peak });
  addCone(kit, { x, z }, { material: "copper", radius: 0.35, bottom: LEVELS.peak - 0.6, top: LEVELS.peak + 0.5 });
  addDisc(kit, { x, z }, { material: "bronze", radius: 0.07, bottom: LEVELS.peak, top: LEVELS.pole });
}

function addTurret(kit: Kit, spot: PlanPoint): void {
  const { foot, turret, cap } = LEVELS;
  addDisc(kit, spot, { material: "buffStone", radius: TURRET.radius, bottom: foot, top: turret });
  addDisc(kit, spot, { material: "copper", radius: TURRET.radius + 0.14, bottom: turret - 0.35, top: turret });
  addCone(kit, spot, { material: "copper", radius: TURRET.radius + 0.1, bottom: turret, top: cap });
}

function addTowerFace(kit: Kit, frame: FacadeFrame): void {
  const { foot, slits, balcony, rail, lintel, eaves } = LEVELS;
  const small = [-1.75, -0.95, 0.95, 1.75].map((x) => ({ x: HALF + x, bottom: slits, width: 0.45, height: 1.3 }));
  const loggia = LOGGIA.map(({ x, width }) => ({ x, bottom: balcony, width, height: lintel - balcony }));
  addStoneWall(kit, frame, { bottom: foot, top: eaves, openings: [...small, ...loggia] });
  const width = 2 * TURRET.inset - 1.4;
  addBox(kit, frame, "copper", { x: HALF, bottom: balcony - 0.25, top: balcony, width, back: 0, front: 0.8 });
  addBox(kit, frame, "copper", { x: HALF, bottom: rail - 0.12, top: rail, width, back: 0.62, front: 0.8 });
  for (let x = HALF - width / 2 + 0.1; x < HALF + width / 2; x += 0.3) addBox(kit, frame, "copper", { x, bottom: balcony, top: rail - 0.12, width: 0.1, back: 0.66, front: 0.76 });
  for (const x of POSTS) addBox(kit, frame, "copper", { x, bottom: balcony - 1, top: eaves + 0.9, width: 0.24, back: 0, front: 0.34 });
  addBox(kit, frame, "copper", { x: HALF, bottom: lintel + 0.05, top: eaves + 0.1, width, back: 0, front: 0.28 });
}

function addDormer(kit: Kit, { x, z }: PlanPoint, side: Side): void {
  const { half, base, peak, depth } = DORMER;
  const reach = HALF + 0.05;
  const plots: Readonly<Record<Side, Plot>> = {
    north: { x: [x - half, x + half], z: [z - reach, z - reach + depth] },
    south: { x: [x - half, x + half], z: [z + reach - depth, z + reach] },
    west: { x: [x - reach, x - reach + depth], z: [z - half, z + half] },
    east: { x: [x + reach - depth, x + reach], z: [z - half, z + half] },
  };
  const plot = plots[side];
  const frame = frameOf(plot, side);
  addBox(kit, frame, "buffStone", { x: half, bottom: LEVELS.eaves, top: base, width: 2 * half, back: -depth, front: 0 });
  addBox(kit, frame, "glass", { x: half, bottom: LEVELS.eaves + 0.3, top: base + 0.5, width: 0.55, back: 0, front: 0.03 });
  addGablePeak(kit, frame, { base, peak, coping: "copper" });
  const [[west, east], [north, south]] = [plot.x, plot.z];
  const isAcross = side === "east" || side === "west";
  const [nw, ne, se, sw] = [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }];
  addRidgeRoof(kit, isAcross
    ? { corners: [sw, nw, ne, se], ridge: [{ x: west, z }, { x: east, z }], eaves: base, peak }
    : { corners: [nw, ne, se, sw], ridge: [{ x, z: north }, { x, z: south }], eaves: base, peak });
}
