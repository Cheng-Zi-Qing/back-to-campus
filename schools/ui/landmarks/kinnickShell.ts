import { addArcade } from "../../../src/architecture/arcade";
import { addRoundColumns, addWall } from "../../../src/architecture/curvedBands";
import { addIronFence } from "../../../src/architecture/ironFence";
import { addBox, addCurtain } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import { facadeFrame, offsetPath, placedIn, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { archedWall } from "../../../src/architecture/romanesque";
import { requirePresent } from "../../../src/invariant";
import { Vector3 } from "three";

export const BRICK = "salmonBrick";
export const GROUND = 7;
export const WALL_TOP = 23.2;

export const IOWA_TABLET = {
  width: 4, height: 7.4, color: "#6f6656", background: "#d3c7ae",
  lines: [{ text: "IOWA", font: "600 200px Georgia, 'Times New Roman', serif", baseline: 330 }, { text: "HAWKEYES", font: "600 150px Georgia, 'Times New Roman', serif", baseline: 1760 }],
} as const;
const PAVING = 7.9;
const STONE_LINE = { bottom: 20, top: 20.3, front: 0.12 } as const;
const COPING = { high: 0.35, front: 0.2 } as const;

const EAST_FRAME = facadeFrame({ x: -1160, z: 230.4 }, { x: -1160.4, z: 361.2 });
const EAST_DEPTH = 1.1;
const GATES = [23.4, 65.4, 107.4] as const;
const GATE_ARCH = { spacing: 6.9, radius: 2.33, springing: 14.2, sleeve: 2.4, sleeveTop: 17.4 } as const;
const NICHES = [2.4, 44.4, 86.4, 128.4] as const;
const NICHE = { apart: 1.9, radius: 0.7, floor: 18.8, springing: 20.1, wide: 4.3 } as const;
const LEDGES = [{ bottom: 18.6, top: 18.8, front: 0.35 }, { bottom: 17.6, top: 17.85, front: 0.8 }] as const;
const CORBEL = { count: 5, bottom: 16.9, wide: 0.3, front: 0.55 } as const;
const SLITS = { offsets: [-15.7, -14.2, -12.7, -11.2, 11.2, 12.7, 14.2, 15.7], bottom: 8.8, top: 9.6, wide: 0.28 } as const;
const FLAGPOLE = { foot: 19.2, top: 29.4, thick: 0.14, out: 0.7 } as const;
const FLAGPOLES = GATES.flatMap((gate) => [-1, 0, 1].map((side) => gate + side * GATE_ARCH.spacing)).concat(GATES[1] - 2 * GATE_ARCH.spacing, GATES[1] + 2 * GATE_ARCH.spacing);

export function addBrickWall(kit: Kit, path: readonly PlanPoint[], { bottom = GROUND, top = WALL_TOP }: Readonly<{ bottom?: number; top?: number }> = {}): void {
  addWall(kit, { path, closed: false, bottom, top, material: BRICK });
  kit.add("precast", sweepGeometry({ path, closed: false, profile: [{ out: 0, y: STONE_LINE.bottom }, { out: STONE_LINE.front, y: STONE_LINE.bottom }, { out: STONE_LINE.front, y: STONE_LINE.top }, { out: 0, y: STONE_LINE.top }] }));
  kit.add("precast", sweepGeometry({ path, closed: false, profile: [{ out: 0, y: top - COPING.high }, { out: COPING.front, y: top - COPING.high }, { out: COPING.front, y: top }, { out: -0.8, y: top }, { out: -0.8, y: top - 2.4 }] }));
}

export function addEastFacade(kit: Kit): void {
  const gates = GATES.flatMap((gate) => [-1, 0, 1].map((side) => ({ x: gate + side * GATE_ARCH.spacing, floor: PAVING, springing: GATE_ARCH.springing, radius: GATE_ARCH.radius })));
  const niches = NICHES.flatMap((niche) => [-1, 1].map((side) => ({ x: niche + (side * NICHE.apart) / 2, floor: NICHE.floor, springing: NICHE.springing, radius: NICHE.radius })));
  addArcade(kit, EAST_FRAME, { material: BRICK, fill: "open", bottom: GROUND, top: WALL_TOP, depth: EAST_DEPTH, arches: [...gates, ...niches] });
  for (const gate of gates) addGateway(kit, gate.x);
  for (const niche of NICHES) addNiche(kit, niche);
  for (const gate of GATES) for (const offset of SLITS.offsets) addBox(kit, EAST_FRAME, "bronze", { x: gate + offset, bottom: SLITS.bottom, top: SLITS.top, width: SLITS.wide, back: 0, front: 0.03 });
  for (const x of FLAGPOLES) addFlagpole(kit, x);
  addStoneLines(kit, EAST_FRAME);
}

function addGateway(kit: Kit, x: number): void {
  const { radius, springing, sleeve, sleeveTop } = GATE_ARCH;
  const width = 2 * radius + 1.2;
  const depth = EAST_DEPTH + sleeve;
  kit.add(BRICK, archedWall({ width, bottom: GROUND, top: sleeveTop, depth: sleeve, arches: [{ x: width / 2, floor: PAVING, springing, radius }] }), placedIn(EAST_FRAME, x - width / 2, 0, -depth));
  addConcourse(kit, { x, width, behind: depth });
  const [from, to] = [-1, 1].map((side): PlanPoint => {
    const spot = new Vector3(x + side * radius, 0, -EAST_DEPTH / 2).applyMatrix4(EAST_FRAME.matrix);
    return { x: spot.x, z: spot.z };
  });
  addIronFence(kit, { from: requirePresent(from, "gate start"), to: requirePresent(to, "gate end"), foot: PAVING, high: GATE_HIGH });
}

const CONCOURSE = { deep: 4.6, top: 16.3, wall: 0.2, column: 0.55, columnsApart: 2.6, columnBehind: 2.2 } as const;
const GATE_HIGH = 2.7;
const FLOOR_PROUD = 0.12;

function addConcourse(kit: Kit, { x, width, behind }: Readonly<{ x: number; width: number; behind: number }>): void {
  const { deep, top, wall, column, columnsApart, columnBehind } = CONCOURSE;
  const [near, far] = [-behind, -behind - deep];
  addBox(kit, EAST_FRAME, "darkRoof", { x, bottom: GROUND, top, width: width + 2 * wall, back: far - wall, front: far });
  for (const side of [-1, 1]) addBox(kit, EAST_FRAME, "darkRoof", { x: x + side * (width + wall) / 2, bottom: GROUND, top, width: wall, back: far, front: near });
  addBox(kit, EAST_FRAME, "bronze", { x, bottom: top, top: top + wall, width: width + 2 * wall, back: far - wall, front: near });
  addBox(kit, EAST_FRAME, "concrete", { x, bottom: GROUND, top: PAVING + FLOOR_PROUD, width, back: far, front: 0 });
  for (const side of [-1, 1]) addBox(kit, EAST_FRAME, "fin", { x: x + (side * columnsApart) / 2, bottom: PAVING, top, width: column, back: near - columnBehind - column, front: near - columnBehind });
}

function addNiche(kit: Kit, x: number): void {
  addBox(kit, EAST_FRAME, BRICK, { x, bottom: NICHE.floor - 0.2, top: NICHE.springing + NICHE.radius + 0.3, width: NICHE.wide, back: -EAST_DEPTH, front: -0.45 });
  for (const { bottom, top, front } of LEDGES) addBox(kit, EAST_FRAME, "precast", { x, bottom, top, width: NICHE.wide, back: 0, front });
  addBox(kit, EAST_FRAME, BRICK, { x, bottom: LEDGES[1].top, top: LEDGES[0].bottom, width: NICHE.wide - 0.2, back: 0, front: LEDGES[0].front - 0.05 });
  for (let corbel = 0; corbel < CORBEL.count; corbel++) addBox(kit, EAST_FRAME, "precast", { x: x + ((corbel + 0.5) / CORBEL.count - 0.5) * NICHE.wide, bottom: CORBEL.bottom, top: LEDGES[1].bottom, width: CORBEL.wide, back: 0, front: CORBEL.front });
}

function addFlagpole(kit: Kit, x: number): void {
  const { foot, top, thick, out } = FLAGPOLE;
  addBox(kit, EAST_FRAME, "precast", { x, bottom: foot, top: foot + 1, width: 0.7, back: 0, front: out + 0.15 });
  addBox(kit, EAST_FRAME, "steel", { x, bottom: foot + 1, top, width: thick, back: out - thick, front: out });
}

function addStoneLines(kit: Kit, frame: FacadeFrame): void {
  const edges = [0, ...NICHES.flatMap((niche) => [niche - NICHE.wide / 2, niche + NICHE.wide / 2]), frame.width];
  for (let index = 0; index < edges.length; index += 2) {
    const [left, right] = [requirePresent(edges[index], "stone line start"), requirePresent(edges[index + 1], "stone line end")];
    if (right > left) addBox(kit, frame, "precast", { x: (left + right) / 2, bottom: STONE_LINE.bottom, top: STONE_LINE.top, width: right - left, back: 0, front: STONE_LINE.front });
  }
  addBox(kit, frame, "precast", { x: frame.width / 2, bottom: WALL_TOP - COPING.high, top: WALL_TOP, width: frame.width, back: -EAST_DEPTH, front: COPING.front });
}

const OVERHANG = { deep: 3, soffit: 12.6, sill: 14.1, bay: 2.4, rows: 5, columnRadius: 0.28 } as const;

const CORNER_GATE = { wide: 11, foot: 7.6, high: 3 } as const;
const NORTH_CORNERS: readonly PlanPoint[] = [{ x: -1320, z: 214 }, { x: -1275, z: 192.8 }, { x: -1214, z: 193 }, { x: -1164.5, z: 219 }];
const distance = (from: PlanPoint, to: PlanPoint): number => Math.hypot(from.x - to.x, from.z - to.z);

function pulledIn(path: readonly PlanPoint[], by: number): PlanPoint[] {
  const toward = (end: PlanPoint | undefined, next: PlanPoint | undefined): PlanPoint => {
    const [from, to] = [requirePresent(end, "path end"), requirePresent(next, "path corner")];
    const share = by / distance(from, to);
    return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
  };
  return [toward(path[0], path[1]), ...path.slice(1, -1), toward(path.at(-1), path.at(-2))];
}

export function addNorthFacade(kit: Kit, face: readonly PlanPoint[]): void {
  const recessed = offsetPath(face, false, -OVERHANG.deep);
  const [west, , , east] = NORTH_CORNERS.map((corner) => requirePresent(recessed.reduce((best, spot) => (distance(spot, corner) < distance(best, corner) ? spot : best)), "north corner"));
  const middle = recessed.slice(recessed.indexOf(requirePresent(west, "west corner")), recessed.indexOf(requirePresent(east, "east corner")) + 1);
  const brick = pulledIn(middle, CORNER_GATE.wide);
  addWall(kit, { path: brick, closed: false, bottom: GROUND, top: OVERHANG.soffit, material: BRICK });
  for (const [from, to] of [[middle[0], brick[0]], [brick.at(-1), middle.at(-1)]] as const) addIronFence(kit, { from: requirePresent(from, "gate start"), to: requirePresent(to, "gate end"), foot: CORNER_GATE.foot, high: CORNER_GATE.high });
  kit.add("bronze", sweepGeometry({ path: face, closed: false, profile: [{ out: -OVERHANG.deep, y: OVERHANG.soffit }, { out: 0, y: OVERHANG.soffit }] }));
  addWall(kit, { path: face, closed: false, bottom: OVERHANG.soffit, top: OVERHANG.sill, material: "fin" });
  face.slice(1).forEach((to, index) => {
    const frame = facadeFrame(requirePresent(face[index], "glass corner"), to);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: OVERHANG.sill, top: WALL_TOP, columns: Math.max(1, Math.round(frame.width / OVERHANG.bay)), rows: OVERHANG.rows, glass: "silverGlass", frameMaterial: "fin" });
  });
  addRoundColumns(kit, { spots: offsetPath(face, false, -1), radius: OVERHANG.columnRadius, bottom: GROUND, top: OVERHANG.soffit, material: "bronze" });
}
