import { BoxGeometry, ExtrudeGeometry, Matrix4, Path, Shape, ShapeGeometry } from "three";
import type { MeshKit } from "../../../src/architecture/meshKit";
import { addSlopedBar } from "../../../src/architecture/balustrade";
import { placedIn, quadsGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";

export type HallMaterial = "smoothStone" | "rusticated" | "sash" | "glass" | "blind" | "door" | "iron";
export type EntranceKind = "framed" | "atGrade" | "arched";
export type HallSide = "north" | "south" | "east" | "west";
export type Entrance = Readonly<{ side: HallSide; bays: readonly number[]; kind: EntranceKind; hasGrille: boolean }>;
export type DoorSpot = Readonly<{ x: number; ground: number; beltTop: number; bay: number }>;
type Kit = MeshKit<HallMaterial>;

const DOOR_BACK = 0.04;
const FRAMED = { width: 1.75, height: 3.25, jamb: 0.55, out: 0.62, lintel: 0.62, rise: 0.62, steps: 4, tread: 0.34, landing: 1.5 } as const;
const AT_GRADE = { width: 1.9, height: 2.15, jamb: 0.32, out: 0.42, lintel: 0.3, rise: 0.08 } as const;
const ARCH = { span: 3.55, out: 0.55, crown: 0.85, center: 1.35, side: 1.2, fanlight: 1.12 } as const;

export function addEntrance(kit: Kit, frame: FacadeFrame, kind: EntranceKind, spot: DoorSpot): void {
  if (kind === "arched") return addArchedEntrance(kit, frame, spot);
  return kind === "framed" ? addFramedDoor(kit, frame, spot) : addDoorAtGrade(kit, frame, spot);
}

export function sideOf({ matrix }: FacadeFrame): HallSide {
  const [outX, outZ] = [matrix.elements[8], matrix.elements[10]];
  if (Math.abs(outX) > Math.abs(outZ)) return outX > 0 ? "east" : "west";
  return outZ > 0 ? "south" : "north";
}

type Box = Readonly<{ x: number; bottom: number; top: number; width: number; back: number; front: number }>;

function box(kit: Kit, frame: FacadeFrame, material: HallMaterial, { x, bottom, top, width, back, front }: Box): void {
  kit.add(material, new BoxGeometry(width, top - bottom, front - back), placedIn(frame, x, (bottom + top) / 2, (back + front) / 2));
}

type Leaves = Readonly<{ x: number; bottom: number; width: number; height: number; transom: number; back: number }>;

export function addDoorLeaves(kit: Kit, frame: FacadeFrame, { x, bottom, width, height, transom, back }: Leaves): void {
  const doorTop = bottom + height - transom;
  box(kit, frame, "door", { x, bottom, top: bottom + height, width, back, front: back + 0.05 });
  if (transom > 0) box(kit, frame, "glass", { x, bottom: doorTop + 0.1, top: bottom + height - 0.1, width: width - 0.2, back: back + 0.05, front: back + 0.06 });
  for (const side of [-1, 1]) {
    const leaf = x + (side * width) / 4;
    box(kit, frame, "door", { x: leaf, bottom: bottom + 0.02, top: doorTop, width: width / 2 - 0.03, back: back + 0.05, front: back + 0.1 });
    box(kit, frame, "glass", { x: leaf, bottom: bottom + (doorTop - bottom) * 0.42, top: doorTop - 0.18, width: width / 2 - 0.34, back: back + 0.1, front: back + 0.11 });
    box(kit, frame, "sash", { x: x + side * 0.1, bottom: bottom + 0.95, top: bottom + 1.35, width: 0.04, back: back + 0.1, front: back + 0.17 });
  }
}

function addFramedDoor(kit: Kit, frame: FacadeFrame, { x, ground }: DoorSpot): void {
  const { width, height, jamb, out, lintel, rise, steps, tread, landing } = FRAMED;
  const sill = ground + rise;
  const head = sill + height;
  addDoorLeaves(kit, frame, { x, bottom: sill, width, height, transom: 0.75, back: DOOR_BACK });
  for (const side of [-1, 1]) {
    box(kit, frame, "smoothStone", { x: x + side * (width / 2 + jamb / 2), bottom: ground - 1, top: head, width: jamb, back: 0, front: out });
    box(kit, frame, "smoothStone", { x: x + side * (width / 2 + 0.09), bottom: sill, top: head, width: 0.18, back: 0, front: out - 0.18 });
  }
  const full = width + 2 * jamb;
  box(kit, frame, "smoothStone", { x, bottom: head, top: head + lintel, width: full, back: 0, front: out });
  box(kit, frame, "smoothStone", { x, bottom: head + lintel, top: head + lintel + 0.12, width: full + 0.24, back: 0, front: out + 0.12 });
  box(kit, frame, "smoothStone", { x, bottom: head + lintel + 0.12, top: head + lintel + 0.28, width: full + 0.44, back: 0, front: out + 0.24 });
  const stairWidth = full + 1.1;
  box(kit, frame, "smoothStone", { x, bottom: ground - 1, top: sill, width: stairWidth, back: 0, front: landing });
  for (let step = 1; step < steps; step++) {
    box(kit, frame, "smoothStone", { x, bottom: ground - 1, top: sill - (step * rise) / steps, width: stairWidth, back: landing, front: landing + step * tread });
  }
  for (const side of [-1, 1]) addHandrail(kit, frame, { x: x + side * (stairWidth / 2 - 0.12), sill, ground, from: landing - 0.5, to: landing + (steps - 1) * tread });
}

type Handrail = Readonly<{ x: number; sill: number; ground: number; from: number; to: number }>;

function addHandrail(kit: Kit, frame: FacadeFrame, { x, sill, ground, from, to }: Handrail): void {
  const high = 0.92;
  const spot = (y: number, out: number) => {
    const { elements } = placedIn(frame, x, y, out);
    return { x: elements[12], y: elements[13], z: elements[14] };
  };
  addSlopedBar((geometry, placement) => kit.add("iron", geometry, placement), { from: spot(sill + high, from), to: spot(ground + high, to), bottom: -0.025, top: 0.025, thickness: 0.05 });
  box(kit, frame, "iron", { x, bottom: sill, top: sill + high, width: 0.045, back: from - 0.02, front: from + 0.02 });
  box(kit, frame, "iron", { x, bottom: ground - 0.1, top: ground + high, width: 0.045, back: to - 0.02, front: to + 0.02 });
}

function addDoorAtGrade(kit: Kit, frame: FacadeFrame, { x, ground, bay }: DoorSpot): void {
  const { width, height, jamb, out, lintel, rise } = AT_GRADE;
  const sill = ground + rise;
  const head = sill + height;
  addDoorLeaves(kit, frame, { x, bottom: sill, width, height, transom: 0, back: DOOR_BACK });
  for (const side of [-1, 1]) {
    box(kit, frame, "smoothStone", { x: x + side * (width / 2 + jamb / 2), bottom: ground - 1, top: head, width: jamb, back: 0, front: out });
    addPosterCase(kit, frame, { x: x + side * bay, bottom: sill + 0.45 });
  }
  const full = width + 2 * jamb;
  box(kit, frame, "smoothStone", { x, bottom: head, top: head + lintel, width: full + 0.2, back: 0, front: out + 0.1 });
  addSmallPediment(kit, frame, { x, base: head + lintel, half: full / 2 + 0.2, rise: 0.5, out: out + 0.16 });
  box(kit, frame, "smoothStone", { x, bottom: ground - 1, top: sill, width: full + 0.6, back: 0, front: 1.5 });
}

function addPosterCase(kit: Kit, frame: FacadeFrame, { x, bottom }: Readonly<{ x: number; bottom: number }>): void {
  box(kit, frame, "door", { x, bottom, top: bottom + 1.35, width: 1.75, back: 0, front: 0.12 });
  box(kit, frame, "blind", { x, bottom: bottom + 0.1, top: bottom + 1.25, width: 1.55, back: 0.12, front: 0.125 });
}

type Pediment = Readonly<{ x: number; base: number; half: number; rise: number; out: number }>;

export function addSmallPediment(kit: Kit, frame: FacadeFrame, { x, base, half, rise, out }: Pediment): void {
  const triangle = new Shape().moveTo(-half, 0).lineTo(half, 0).lineTo(0, rise).closePath();
  kit.add("smoothStone", new ExtrudeGeometry(triangle, { depth: out - 0.12, bevelEnabled: false }), placedIn(frame, x, base, 0));
  const slope = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    const placement = placedIn(frame, x + (side * half) / 2, base + rise / 2 + 0.06, out / 2).multiply(new Matrix4().makeRotationZ(-side * slope));
    kit.add("smoothStone", new BoxGeometry(Math.hypot(half, rise) + 0.1, 0.13, out), placement);
  }
}

const archPath = (x: number, foot: number, spring: number, radius: number): Path =>
  new Path().moveTo(x - radius, foot).lineTo(x - radius, spring).absarc(x, spring, radius, Math.PI, 0, true).lineTo(x + radius, foot).closePath();

function addArchedEntrance(kit: Kit, frame: FacadeFrame, { x, ground, beltTop, bay }: DoorSpot): void {
  const beltBottom = beltTop - 0.6;
  const foot = ground - 1;
  const half = (ARCH.span * bay) / 2;
  const block = new Shape().moveTo(-half, foot).lineTo(half, foot).lineTo(half, beltBottom).lineTo(-half, beltBottom).closePath();
  const crown = beltBottom - ARCH.crown;
  block.holes.push(archPath(0, foot + 0.01, crown - ARCH.center, ARCH.center));
  for (const side of [-1, 1]) block.holes.push(archPath(side * bay, foot + 0.01, crown - ARCH.side, ARCH.side));
  kit.add("rusticated", new ExtrudeGeometry(block, { depth: ARCH.out, bevelEnabled: false, curveSegments: 20 }), placedIn(frame, x, 0, 0));
  box(kit, frame, "smoothStone", { x, bottom: beltBottom, top: beltTop, width: half * 2 + 0.3, back: 0, front: ARCH.out + 0.22 });
  for (const offset of [-bay, 0, bay]) addKeystone(kit, frame, { x: x + offset, bottom: crown - 0.12, top: beltBottom });
  addArchedDoor(kit, frame, { x, ground, spring: crown - ARCH.center });
  for (const side of [-1, 1]) addNicheWindow(kit, frame, { x: x + side * bay, top: crown - 0.45 });
}

function addKeystone(kit: Kit, frame: FacadeFrame, { x, bottom, top }: Readonly<{ x: number; bottom: number; top: number }>): void {
  const [low, high, front] = [0.17, 0.27, ARCH.out + 0.14];
  const face = [[-low, bottom, front], [low, bottom, front], [high, top, front], [-high, top, front]] as const;
  const left = [[-low, bottom, ARCH.out], [-low, bottom, front], [-high, top, front], [-high, top, ARCH.out]] as const;
  const right = [[low, bottom, front], [low, bottom, ARCH.out], [high, top, ARCH.out], [high, top, front]] as const;
  const under = [[-low, bottom, ARCH.out], [low, bottom, ARCH.out], [low, bottom, front], [-low, bottom, front]] as const;
  kit.add("smoothStone", quadsGeometry([face, left, right, under]), placedIn(frame, x, 0, 0));
}

function addArchedDoor(kit: Kit, frame: FacadeFrame, { x, ground, spring }: Readonly<{ x: number; ground: number; spring: number }>): void {
  const width = ARCH.fanlight * 2;
  const fan = new Shape().moveTo(-ARCH.fanlight, 0).absarc(0, 0, ARCH.fanlight, Math.PI, 0, true).closePath();
  kit.add("glass", new ShapeGeometry(fan, 20), placedIn(frame, x, spring, 0.06));
  for (const angle of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
    const bar = placedIn(frame, x + (Math.cos(angle) * ARCH.fanlight) / 2, spring + (Math.sin(angle) * ARCH.fanlight) / 2, 0.08).multiply(new Matrix4().makeRotationZ(angle));
    kit.add("sash", new BoxGeometry(ARCH.fanlight, 0.05, 0.05), bar);
  }
  box(kit, frame, "sash", { x, bottom: spring - 0.16, top: spring + 0.05, width: width + 0.1, back: 0, front: 0.16 });
  addDoorLeaves(kit, frame, { x, bottom: ground + 0.12, width, height: spring - 0.16 - ground - 0.12, transom: 0, back: DOOR_BACK });
  box(kit, frame, "smoothStone", { x, bottom: ground - 1, top: ground + 0.12, width: 3.4, back: 0, front: 1.9 });
}

function addNicheWindow(kit: Kit, frame: FacadeFrame, { x, top }: Readonly<{ x: number; top: number }>): void {
  const [width, height] = [1.15, 1.3];
  const bottom = top - height;
  box(kit, frame, "glass", { x, bottom, top, width, back: 0, front: 0.03 });
  for (const side of [-1, 0, 1]) box(kit, frame, "sash", { x: x + (side * width) / 2, bottom, top, width: 0.09, back: 0, front: 0.1 });
  for (const y of [bottom, top]) box(kit, frame, "sash", { x, bottom: y - 0.045, top: y + 0.045, width, back: 0, front: 0.1 });
  box(kit, frame, "smoothStone", { x, bottom: bottom - 0.3, top: bottom - 0.08, width: 1.95, back: 0, front: 0.36 });
}

export function addGrille(kit: Kit, frame: FacadeFrame, { x, bottom, top, width }: Readonly<{ x: number; bottom: number; top: number; width: number }>): void {
  box(kit, frame, "door", { x, bottom, top, width, back: -0.1, front: 0.01 });
  const cell = width / 5;
  const rows = Math.round((top - bottom) / cell);
  const step = (top - bottom) / rows;
  for (let column = 0; column <= 5; column++) box(kit, frame, "smoothStone", { x: x - width / 2 + column * cell, bottom, top, width: 0.12, back: 0, front: 0.1 });
  for (let row = 0; row <= rows; row++) box(kit, frame, "smoothStone", { x, bottom: bottom + row * step - 0.06, top: bottom + row * step + 0.06, width, back: 0, front: 0.1 });
}
