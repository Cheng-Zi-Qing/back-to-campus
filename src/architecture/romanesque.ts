import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Matrix4, Path, Shape } from "three";
import { requirePresent } from "../invariant";
import { addBox, addPanedWindow } from "./facade";
import type { FacadeMaterial, Kit, WallLook, WindowRow } from "./facade";
import { facadeFrame, placedIn, quadsGeometry, wallGeometry } from "./parts";
import type { FacadeFrame, Opening, PlanPoint } from "./parts";

const LOOK: WallLook = { stone: "buffTrim", frame: "bronze", bay: 2, windowWidth: 1.1, rows: [], panes: [1, 3] };
const REVEAL = 0.28;

export type StoneWall = Readonly<{ bottom: number; top: number; openings: readonly Opening[] }>;

export function addStoneWall(kit: Kit, frame: FacadeFrame, { bottom, top, openings }: StoneWall): void {
  kit.add("buffStone", wallGeometry({ width: frame.width, bottom, top, openings, reveal: REVEAL }), placedIn(frame, 0, 0, 0));
  openings.forEach((opening, index) => {
    addPanedWindow(kit, frame, { opening, look: LOOK, hasBlind: index % 3 === 1 });
    addBox(kit, frame, "buffTrim", { x: opening.x, bottom: opening.bottom + opening.height, top: opening.bottom + opening.height + 0.28, width: opening.width + 0.3, back: -0.05, front: 0.07 });
  });
}

const DENTIL = { spacing: 0.62, wide: 0.24, high: 0.26, front: 0.32 } as const;

export function addDentilCornice(kit: Kit, frame: FacadeFrame, eaves: number): void {
  const { width } = frame;
  addBox(kit, frame, "buffTrim", { x: width / 2, bottom: eaves - 0.75, top: eaves - 0.5, width, back: 0, front: 0.1 });
  addBox(kit, frame, "buffTrim", { x: width / 2, bottom: eaves - 0.24, top: eaves, width: width + 0.8, back: 0, front: 0.44 });
  const count = Math.max(1, Math.floor(width / DENTIL.spacing));
  for (let index = 0; index < count; index++) addBox(kit, frame, "buffTrim", { x: ((index + 0.5) * width) / count, bottom: eaves - 0.24 - DENTIL.high, top: eaves - 0.24, width: DENTIL.wide, back: 0, front: DENTIL.front });
}

export function addStringCourse(kit: Kit, frame: FacadeFrame, level: number): void {
  addBox(kit, frame, "buffTrim", { x: frame.width / 2, bottom: level, top: level + 0.24, width: frame.width + 0.16, back: 0, front: 0.09 });
}

export type RidgeRoof = Readonly<{ corners: readonly [PlanPoint, PlanPoint, PlanPoint, PlanPoint]; ridge: readonly [PlanPoint, PlanPoint]; eaves: number; peak: number; material?: FacadeMaterial }>;

export function addRidgeRoof(kit: Kit, { corners: [a, b, c, d], ridge: [near, far], eaves, peak, material = "darkRoof" }: RidgeRoof): void {
  const low = ({ x, z }: PlanPoint) => [x, eaves, z] as const;
  const high = ({ x, z }: PlanPoint) => [x, peak, z] as const;
  const middle = (from: PlanPoint, to: PlanPoint) => low({ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 });
  kit.add(material, quadsGeometry([
    [high(near), low(a), middle(a, b), low(b)],
    [low(b), low(c), high(far), high(near)],
    [high(far), low(c), middle(c, d), low(d)],
    [low(d), low(a), high(near), high(far)],
  ]));
}

export type GablePeak = Readonly<{ base: number; peak: number; coping?: FacadeMaterial; wall?: FacadeMaterial }>;
const COPING = { thick: 0.42, front: 0.18, back: 0.35 } as const;

export function addGablePeak(kit: Kit, frame: FacadeFrame, { base, peak, coping = "buffTrim", wall: wallMaterial = "buffStone" }: GablePeak): void {
  const { width } = frame;
  const wall = new Shape().moveTo(0, base).lineTo(width, base).lineTo(width / 2, peak).lineTo(0, base);
  kit.add(wallMaterial, new ExtrudeGeometry(wall, { depth: COPING.back, bevelEnabled: false }), placedIn(frame, 0, 0, -COPING.back));
  const edge = new Shape().moveTo(-0.1, base).lineTo(0.35, base).lineTo(width / 2, peak - COPING.thick).lineTo(width - 0.35, base).lineTo(width + 0.1, base).lineTo(width / 2, peak + 0.12).lineTo(-0.1, base);
  kit.add(coping, new ExtrudeGeometry(edge, { depth: COPING.back + COPING.front, bevelEnabled: false }), placedIn(frame, 0, 0, -COPING.back));
}

export type HalfRound = Readonly<{ x: number; bottom: number; radius: number }>;

export function addHalfRoundWindow(kit: Kit, frame: FacadeFrame, { x, bottom, radius }: HalfRound): void {
  kit.add("buffTrim", halfRing(radius, radius + 0.35, 0.12), placedIn(frame, x, bottom, 0));
  const glass = new Shape().moveTo(-radius, 0).lineTo(radius, 0).absarc(0, 0, radius, 0, Math.PI, false);
  kit.add("glass", new ExtrudeGeometry(glass, { depth: 0.03, bevelEnabled: false }), placedIn(frame, x, bottom, 0));
  for (const spoke of [-0.33, 0.33]) addBox(kit, frame, "bronze", { x: x + spoke * radius, bottom, top: bottom + radius * 0.94, width: 0.07, back: 0.03, front: 0.07 });
}

export function halfRing(inner: number, outer: number, depth: number): ExtrudeGeometry {
  const ring = new Shape().moveTo(outer, 0).absarc(0, 0, outer, 0, Math.PI, false).lineTo(-inner, 0).absarc(0, 0, inner, Math.PI, 0, true).lineTo(outer, 0);
  return new ExtrudeGeometry(ring, { depth, bevelEnabled: false, curveSegments: 24 });
}

export type Arch = Readonly<{ x: number; floor: number; springing: number; radius: number }>;
export type ArchedWall = Readonly<{ width: number; bottom: number; top: number; depth: number; arches: readonly Arch[] }>;

export function archedWall({ width, bottom, top, depth, arches }: ArchedWall): ExtrudeGeometry {
  const wall = new Shape().moveTo(0, bottom).lineTo(width, bottom).lineTo(width, top).lineTo(0, top).lineTo(0, bottom);
  wall.holes.push(...arches.map(({ x, floor, springing, radius }) => new Path().moveTo(x - radius, floor).lineTo(x - radius, springing).absarc(x, springing, radius, Math.PI, 0, true).lineTo(x + radius, floor).lineTo(x - radius, floor)));
  return new ExtrudeGeometry(wall, { depth, bevelEnabled: false, curveSegments: 24 });
}

export type ArchedPortal = Readonly<{ bottom: number; top: number; floor: number; springing: number; radius: number; ringWidth: number; depth: number }>;

export function addArchedPortal(kit: Kit, frame: FacadeFrame, { bottom, top, floor, springing, radius, ringWidth, depth }: ArchedPortal): void {
  const { width } = frame;
  kit.add("buffStone", archedWall({ width, bottom, top, depth, arches: [{ x: width / 2, floor, springing, radius }] }), placedIn(frame, 0, 0, -depth));
  kit.add("buffTrim", halfRing(radius, radius + ringWidth, 0.14), placedIn(frame, width / 2, springing, 0));
}

export type RoundTower = Readonly<{ center: PlanPoint; radius: number; foot: number; eaves: number; peak: number; windowTurns: readonly number[]; rows: readonly WindowRow[]; hasArches: boolean; finial: number }>;
const TOWER_SIDES = 18;
const TOWER_WINDOW = 0.92;
const TURN = (2 * Math.PI) / TOWER_SIDES;

export function towerOutline(center: PlanPoint, radius: number): readonly PlanPoint[] {
  return Array.from({ length: TOWER_SIDES }, (_, side) => ({ x: center.x + radius * Math.cos((side - 0.5) * TURN), z: center.z + radius * Math.sin((side - 0.5) * TURN) }));
}

export function addRoundTower(kit: Kit, { center, radius, foot, eaves, peak, windowTurns, rows, hasArches, finial }: RoundTower): void {
  const outline = towerOutline(center, radius);
  const windowSides = new Set(windowTurns.map((degrees) => (Math.round((degrees * Math.PI) / 180 / TURN) + TOWER_SIDES) % TOWER_SIDES));
  outline.forEach((from, side) => {
    const frame = facadeFrame(from, requirePresent(outline[(side + 1) % TOWER_SIDES], "tower corner"));
    const openings = windowSides.has(side) ? rows.map(({ sill, height }): Opening => ({ x: frame.width / 2, bottom: sill, width: TOWER_WINDOW, height })) : [];
    addStoneWall(kit, frame, { bottom: foot, top: eaves, openings });
    const highest = openings.at(-1);
    if (hasArches && highest !== undefined) kit.add("buffTrim", halfRing(TOWER_WINDOW / 2, TOWER_WINDOW / 2 + 0.14, 0.1), placedIn(frame, highest.x, highest.bottom + highest.height + 0.28, 0));
  });
  addDisc(kit, center, { material: "buffTrim", radius: radius + 0.14, bottom: eaves - 0.8, top: eaves - 0.55 });
  addDisc(kit, center, { material: "buffTrim", radius: radius + 0.36, bottom: eaves - 0.25, top: eaves });
  addCone(kit, center, { material: "darkRoof", radius: radius + 0.42, bottom: eaves, top: peak });
  if (finial > 0) addCone(kit, center, { material: "copper", radius: 0.34, bottom: peak - 0.4, top: peak + finial });
}

export type Round = Readonly<{ material: FacadeMaterial; radius: number; bottom: number; top: number }>;
const ROUND_SIDES = 32;

export function addDisc(kit: Kit, { x, z }: PlanPoint, { material, radius, bottom, top }: Round): void {
  kit.add(material, new CylinderGeometry(radius, radius, top - bottom, ROUND_SIDES), new Matrix4().makeTranslation(x, (bottom + top) / 2, z));
}

export function addCone(kit: Kit, { x, z }: PlanPoint, { material, radius, bottom, top }: Round): void {
  kit.add(material, new ConeGeometry(radius, top - bottom, ROUND_SIDES), new Matrix4().makeTranslation(x, (bottom + top) / 2, z));
}
