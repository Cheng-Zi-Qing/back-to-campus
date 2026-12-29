import { Vector3 } from "three";
import { requirePresent } from "../invariant";
import { addBox, addCurtain, DEEP } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, placedIn, quadsGeometry, wallGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";
import { addDoorScreen } from "./rooms";

type Inward = readonly [along: number, depth: number];
export type RecessedEntrance = Readonly<{
  front: Readonly<{ start: PlanPoint; end: PlanPoint }>;
  sideWall: readonly Inward[];
  floor: number;
  doorHead: number;
  panelTop: number;
  glassTop: number;
  top: number;
  upperDepth: number;
  doorDepth: number;
  doorPairs: number;
  wall: FacadeMaterial;
  isOpen?: true;
  doorsAt?: readonly number[];
}>;

const ROOM_DEPTH = 9;
const SHOPFRONTS = [-8.6, -4.8] as const;
const SEAM_SPACING = 0.42;
const PANE = 1.6;

const worldPoint = (frame: FacadeFrame, [along, depth]: Inward): PlanPoint => {
  const { x, z } = new Vector3().setFromMatrixPosition(placedIn(frame, along, 0, -depth));
  return { x, z };
};

const frameOfEntrance = ({ front }: RecessedEntrance): FacadeFrame => facadeFrame(front.start, front.end);

export function recessOutline(entrance: RecessedEntrance): readonly PlanPoint[] {
  const frame = frameOfEntrance(entrance);
  const { sideWall, doorDepth } = entrance;
  const corners: readonly Inward[] = [[frame.width, 0], [frame.width, doorDepth], ...sideWall.toReversed()];
  return corners.map((corner) => worldPoint(frame, corner));
}

const sideAt = (sideWall: readonly Inward[], depth: number): number => {
  const index = sideWall.findIndex(([, reach]) => reach >= depth);
  const [toAlong, toDepth] = requirePresent(sideWall[index], "side wall beyond depth");
  const [fromAlong, fromDepth] = sideWall[index - 1] ?? [toAlong, toDepth];
  return toDepth === fromDepth ? toAlong : fromAlong + ((toAlong - fromAlong) * (depth - fromDepth)) / (toDepth - fromDepth);
};

export function addRecessedEntrance(kit: Kit, entrance: RecessedEntrance): void {
  const frame = frameOfEntrance(entrance);
  const { sideWall, doorDepth, upperDepth, doorHead, glassTop, top, wall } = entrance;
  const { width } = frame;
  const outline = recessOutline(entrance);
  for (const [index, start] of outline.slice(0, -1).entries()) {
    if (index === 1) continue;
    const side = facadeFrame(start, requirePresent(outline[index + 1], "recess corner"));
    kit.add(wall, wallGeometry({ width: side.width, bottom: DEEP, top, openings: [], reveal: 0 }), side.matrix);
  }
  kit.add(wall, wallGeometry({ width, bottom: glassTop, top, openings: [], reveal: 0 }), frame.matrix);
  addLevel(kit, frame, { sideWall, from: 0, to: upperDepth, level: glassTop });
  addLevel(kit, frame, { sideWall, from: upperDepth, to: doorDepth, level: doorHead });
  addUpperGlass(kit, frame, entrance);
  addDoors(kit, frame, entrance);
}

type Level = Readonly<{ sideWall: readonly Inward[]; from: number; to: number; level: number }>;

function addLevel(kit: Kit, frame: FacadeFrame, { sideWall, from, to, level }: Level): void {
  const depths = [from, ...sideWall.map(([, depth]) => depth).filter((depth) => depth > from && depth < to), to];
  const point = (along: number, depth: number): readonly [number, number, number] => {
    const { x, z } = worldPoint(frame, [along, depth]);
    return [x, level, z];
  };
  kit.add("bronze", quadsGeometry(depths.slice(1).map((far, index) => {
    const near = depths[index] ?? from;
    return [point(sideAt(sideWall, near), near), point(sideAt(sideWall, far), far), point(frame.width, far), point(frame.width, near)] as const;
  })));
}

function addUpperGlass(kit: Kit, frame: FacadeFrame, { sideWall, upperDepth, doorHead, panelTop, glassTop }: RecessedEntrance): void {
  const plane = inwardFrame(frame, upperDepth);
  const left = sideAt(sideWall, upperDepth);
  const span = frame.width - left;
  const middle = left + span / 2;
  addCurtain(kit, plane, { left, right: frame.width, bottom: panelTop, top: glassTop, columns: Math.round(span / PANE), rows: 1, frameMaterial: "bronze" });
  addBox(kit, plane, "bronze", { x: middle, bottom: doorHead, top: panelTop, width: span, back: 0, front: 0.16 });
  addBox(kit, plane, "bronze", { x: middle, bottom: panelTop - 0.06, top: panelTop + 0.06, width: span, back: 0, front: 0.24 });
  for (let x = left + SEAM_SPACING / 2; x < frame.width; x += SEAM_SPACING) addBox(kit, plane, "bronze", { x, bottom: doorHead, top: panelTop, width: 0.035, back: 0.16, front: 0.21 });
}

function addDoors(kit: Kit, frame: FacadeFrame, { sideWall, doorDepth, doorPairs, floor, doorHead, isOpen, doorsAt }: RecessedEntrance): void {
  const plane = inwardFrame(frame, doorDepth);
  const left = sideAt(sideWall, doorDepth);
  const span = frame.width - left;
  const middle = left + span / 2;
  if (isOpen === true) {
    addDoorScreen(kit, plane, { left, right: frame.width, floor, top: doorHead, doors: doorsAt ?? doorMiddles({ left, span, doorPairs }), glass: "clearGlass", bar: "bronze" });
    return;
  }
  addCurtain(kit, plane, { left, right: frame.width, bottom: floor + 2.55, top: doorHead, columns: doorPairs, rows: 2, glass: "clearGlass", frameMaterial: "bronze" });
  addCurtain(kit, plane, { left, right: frame.width, bottom: floor, top: floor + 2.55, columns: doorPairs, rows: 1, glass: "clearGlass", frameMaterial: "bronze" });
  for (let pair = 0; pair < doorPairs; pair++) addClearDoors(kit, plane, { x: left + ((pair + 0.5) * span) / doorPairs, floor });
  addBox(kit, plane, "concrete", { x: middle, bottom: floor - 0.3, top: floor, width: span, back: -ROOM_DEPTH, front: 0.3 });
  addBox(kit, plane, "interior", { x: middle, bottom: floor, top: doorHead, width: span, back: -ROOM_DEPTH - 0.1, front: -ROOM_DEPTH });
  addBox(kit, plane, "interior", { x: middle, bottom: doorHead - 0.1, top: doorHead, width: span, back: -ROOM_DEPTH, front: 0 });
  addBox(kit, plane, "curtainGlass", { x: middle, bottom: floor, top: floor + 2.7, width: span - 0.4, back: -ROOM_DEPTH, front: -ROOM_DEPTH + 0.05 });
  for (const x of [left + 0.05, frame.width - 0.05]) {
    addBox(kit, plane, "interior", { x, bottom: floor, top: doorHead, width: 0.1, back: -ROOM_DEPTH, front: 0 });
    for (const back of SHOPFRONTS) addBox(kit, plane, "curtainGlass", { x, bottom: floor + 0.1, top: floor + 2.7, width: 0.16, back, front: back + 2.9 });
  }
}

const doorMiddles = ({ left, span, doorPairs }: Readonly<{ left: number; span: number; doorPairs: number }>): readonly number[] => Array.from({ length: doorPairs }, (_, pair) => left + ((pair + 0.5) * span) / doorPairs);

export function openDoorSpots(entrance: RecessedEntrance): readonly PlanPoint[] {
  const frame = frameOfEntrance(entrance);
  const left = sideAt(entrance.sideWall, entrance.doorDepth);
  const doors = entrance.doorsAt ?? doorMiddles({ left, span: frame.width - left, doorPairs: entrance.doorPairs });
  return doors.map((along) => worldPoint(frame, [along, entrance.doorDepth]));
}

function addClearDoors(kit: Kit, plane: FacadeFrame, { x, floor }: Readonly<{ x: number; floor: number }>): void {
  for (const offset of [-0.96, 0, 0.96]) addBox(kit, plane, "bronze", { x: x + offset, bottom: floor, top: floor + 2.4, width: 0.13, back: 0.1, front: 0.2 });
  for (const [bottom, top] of [[0, 0.28], [2.3, 2.42]] as const) addBox(kit, plane, "bronze", { x, bottom: floor + bottom, top: floor + top, width: 2, back: 0.1, front: 0.2 });
  for (const side of [-1, 1]) addBox(kit, plane, "steel", { x: x + side * 0.15, bottom: floor + 0.9, top: floor + 1.35, width: 0.035, back: 0.2, front: 0.27 });
}

const inwardFrame = (frame: FacadeFrame, depth: number): FacadeFrame => ({ matrix: placedIn(frame, 0, 0, -depth), width: frame.width });
