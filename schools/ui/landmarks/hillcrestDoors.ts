import { addBox, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { cantedOutline } from "../../../src/architecture/collegiateGothic";
import { addFlatTop, addWindowedWall } from "../../../src/architecture/windowedBlock";
import { BRICK, STONE, WING_ROWS, windowsOf } from "./hillcrestWall";

const RED: FacadeMaterial = "redDoor";

export function addPlainDoor(kit: Kit, frame: FacadeFrame, { x, floor, material = RED }: Readonly<{ x: number; floor: number; material?: FacadeMaterial }>): void {
  addBox(kit, frame, material, { x, bottom: floor, top: floor + 2.15, width: 1.05, back: 0, front: 0.06 });
  addBox(kit, frame, "curtainGlass", { x: x + 0.25, bottom: floor + 1.15, top: floor + 1.8, width: 0.16, back: 0.06, front: 0.075 });
  addBox(kit, frame, STONE, { x, bottom: floor - 0.3, top: floor, width: 1.7, back: 0, front: 0.7 });
}

export type Portal = Readonly<{ x: number; width: number; floor: number; top: number; door: Readonly<{ width: number; springing: number; rise: number }>; out: number; leaf: "red" | "glass" }>;

export function addPortal(kit: Kit, frame: FacadeFrame, { x, width, floor, top, door, out, leaf }: Portal): void {
  const face: FacadeFrame = { matrix: placedIn(frame, x - width / 2, 0, out), width };
  addLowArchWall(kit, face, { bottom: floor - 1.2, top, depth: out, wall: STONE, trim: STONE, arches: [{ x: width / 2, width: door.width, sill: floor, springing: door.springing, rise: door.rise, panes: [1, 1], isOpen: true }] });
  addBox(kit, frame, STONE, { x, bottom: top, top: top + 0.16, width: width + 0.16, back: 0, front: out + 0.08 });
  addBox(kit, frame, STONE, { x, bottom: floor - 0.4, top: floor, width: door.width + 0.6, back: 0, front: out + 1 });
  addBox(kit, frame, "darkRoof", { x, bottom: floor, top: door.springing + door.rise, width: door.width, back: 0, front: 0.03 });
  if (leaf === "glass") addGlassDoors(kit, frame, { x, floor });
  else {
    addBox(kit, frame, RED, { x: x - door.width / 6, bottom: floor, top: floor + 2.2, width: door.width * 0.62, back: 0.03, front: 0.09 });
    addBox(kit, frame, "curtainGlass", { x: x + door.width / 3, bottom: floor, top: floor + 2.2, width: door.width * 0.28, back: 0.03, front: 0.08 });
  }
}

const SOUTH_BAY = { width: 3.8, depth: 1.15, cant: 0.95 } as const;
const SOUTH_PORCH = { width: 4.4, out: 1.9, floor: -0.35, top: 3.95, door: { width: 1.9, springing: 1.75, rise: 0.75 } } as const;
const BUTTRESS = { width: 0.75, steps: [{ out: 1.1, top: 1.2 }, { out: 0.75, top: 2.7 }, { out: 0.35, top: 3.9 }], cap: 4.7 } as const;

export function addGothicPorch(kit: Kit, frame: FacadeFrame, x: number, top: number): void {
  addPortal(kit, frame, { x, ...SOUTH_PORCH, leaf: "red" });
  for (const side of [-1, 1]) {
    const middle = x + side * (SOUTH_PORCH.width / 2 - 0.1);
    for (const { out, top: high } of BUTTRESS.steps) addBox(kit, frame, STONE, { x: middle, bottom: -2, top: high, width: BUTTRESS.width, back: 0, front: SOUTH_PORCH.out + out });
    addBox(kit, frame, STONE, { x: middle, bottom: 3.9, top: BUTTRESS.cap, width: 0.55, back: SOUTH_PORCH.out - 0.3, front: SOUTH_PORCH.out + 0.25 });
  }
  const corners = cantedOutline(frame, { x, ...SOUTH_BAY });
  addFacets(kit, corners, { foot: SOUTH_PORCH.top, top: top + 0.1, wall: STONE });
}

function addFacets(kit: Kit, corners: readonly PlanPoint[], { foot, top, wall }: Readonly<{ foot: number; top: number; wall: FacadeMaterial }>): void {
  corners.slice(1).forEach((end, index) => {
    const facet = facadeFrame(corners[index] ?? end, end);
    const rows = [...WING_ROWS, { sill: 4.55, height: 1.5 }];
    const kinds = facet.width > 1.7 ? "pair" : "single";
    addWindowedWall(kit, facet, { foot, top, wall, trim: STONE, windows: rows.flatMap((row) => windowsOf({ x: facet.width / 2, kind: kinds }, row)).map(({ opening, panes }) => ({ opening: { ...opening, width: Math.min(opening.width, 0.8) }, panes })) });
  });
  addFlatTop(kit, { outline: corners, top, drop: 0.3, wall, trim: STONE });
}

const END_BAY = { half: 3.7, shoulder: 3, cheek: 1, nose: 1.8, top: 6.7, foot: -4 } as const;
const END_ARCH = { width: 1.9, sill: -0.6, springing: 0.7, rise: 0.55 } as const;

export function addEndBay(kit: Kit, frame: FacadeFrame, x: number): void {
  const { half, shoulder, cheek, nose, top, foot } = END_BAY;
  const corners = ([[half, -0.05], [shoulder, cheek], [0, nose], [-shoulder, cheek], [-half, -0.05]] as const).map(([aside, out]) => {
    const { elements } = placedIn(frame, x + aside, 0, out);
    return { x: elements[12] ?? 0, z: elements[14] ?? 0 };
  });
  corners.slice(1).forEach((end, index) => {
    const facet = facadeFrame(corners[index] ?? end, end);
    const isWide = facet.width > 2;
    addLowArchWall(kit, facet, { bottom: foot, top: 2, depth: 0.35, wall: BRICK, trim: STONE, arches: isWide ? [{ ...END_ARCH, x: facet.width / 2, panes: [2, 1] }] : [] });
    addWindowedWall(kit, facet, { foot: 2, top, wall: BRICK, trim: STONE, windows: isWide ? windowsOf({ x: facet.width / 2, kind: "triple" }, { sill: 2.8, height: 2.5 }).map(({ opening, panes }) => ({ opening: { ...opening, width: 0.72, x: facet.width / 2 + (opening.x - facet.width / 2) * 0.82 }, panes })) : [] });
  });
  addFlatTop(kit, { outline: corners, top, drop: 0.3, wall: BRICK, trim: STONE });
}

const ARCADE = { floor: 1.55, belt: 5, depth: 0.5, recess: 2.6 } as const;

export function addPorchArch(kit: Kit, frame: FacadeFrame, { width, springing, rise, hasDoor }: Readonly<{ width: number; springing: number; rise: number; hasDoor: boolean }>): void {
  const x = frame.width / 2;
  addLowArchWall(kit, frame, { bottom: -4, top: ARCADE.belt, depth: ARCADE.depth, wall: BRICK, trim: STONE, arches: [{ x, width, sill: ARCADE.floor, springing, rise, panes: [1, 1], isOpen: true }] });
  addWindowedWall(kit, frame, { foot: ARCADE.belt, top: 9, wall: BRICK, trim: STONE, windows: windowsOf({ x, kind: "triple" }, { sill: 5.7, height: 1.8 }).map(({ opening, panes }) => ({ opening: { ...opening, width: 0.62, x: x + (opening.x - x) * 0.72 }, panes })) });
  addBox(kit, frame, BRICK, { x, bottom: -1, top: ARCADE.belt, width: frame.width, back: -ARCADE.recess - 0.2, front: -ARCADE.recess });
  addBox(kit, frame, "concrete", { x, bottom: -1, top: ARCADE.floor, width: frame.width, back: -ARCADE.recess, front: 0.5 });
  if (hasDoor) addPlainDoor(kit, { matrix: placedIn(frame, 0, 0, -ARCADE.recess), width: frame.width }, { x, floor: ARCADE.floor });
}

export const endsOf = (outline: readonly PlanPoint[], index: number): FacadeFrame => facadeFrame(outline[index] ?? { x: 0, z: 0 }, outline[(index + 1) % outline.length] ?? { x: 0, z: 0 });
