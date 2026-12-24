import type { Matrix4 } from "three";
import { addBox, addCurtain, addGlassDoors, DEEP, WINDOW_REVEAL } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { facadeFrame, placedIn, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, PlanPoint } from "../../../src/architecture/parts";

type Span = readonly [from: number, to: number];
export const OFFICE_FRONT: Readonly<{ start: PlanPoint; end: PlanPoint }> = { start: { x: 8.2, z: 200.7 }, end: { x: 8.9, z: 143.9 } };

const TOP = 8.04;
const FLOOR = -2.62;
const BAND: Span = [-0.25, 0];
const LARGE_WINDOWS: readonly Span[] = [[6.2, 15.3], [36.05, 45.15]];
const LARGE_WINDOW_TOP = 1.15;
const ENTRANCE: Span = [19.45, 31.9];
const PILLARS: readonly Span[] = [[21, 21.65], [29.9, 30.55]];
const RECESS: Span = [21.65, 29.9];
const MIDDLE: Span = [25.45, 25.9];
const RECESS_DEPTH = 1;
const UPPER: Span = [2.65, 5.85];
const CANOPY = { span: [20.8, 30.8], bottom: 1.35, top: 2, reach: 1.5 } as const;
const JOINTS = [1.35, 5.85] as const;

const middleOf = ([from, to]: Span): number => (from + to) / 2;
const sizeOf = ([from, to]: Span): number => to - from;
const behind = (frame: FacadeFrame, depth: number): FacadeFrame => ({ matrix: placedIn(frame, 0, 0, -depth), width: frame.width });

export function addOfficeFront(kit: Kit, frame: FacadeFrame): void {
  const openings: readonly Opening[] = [
    ...LARGE_WINDOWS.map((span): Opening => ({ x: middleOf(span), bottom: FLOOR, width: sizeOf(span), height: LARGE_WINDOW_TOP - FLOOR })),
    { x: middleOf(ENTRANCE), bottom: FLOOR, width: sizeOf(ENTRANCE), height: UPPER[1] - FLOOR },
  ];
  kit.add("brick", wallGeometry({ width: frame.width, bottom: DEEP, top: TOP, openings, reveal: WINDOW_REVEAL }), frame.matrix);
  for (const level of JOINTS) for (const span of [[0, 5.8], [15.6, ENTRANCE[0]], [ENTRANCE[1], 35.7], [45.5, frame.width]] as const) {
    addBox(kit, frame, "bronze", { x: middleOf(span), bottom: level, top: level + 0.04, width: sizeOf(span), back: 0, front: 0.015 });
  }
  const glazing = behind(frame, 0.24);
  for (const span of LARGE_WINDOWS) {
    addGlazedBay(kit, glazing, { span, top: LARGE_WINDOW_TOP, columns: 6 });
    addHangingWindow(kit, frame, span);
  }
  for (const span of [[ENTRANCE[0], PILLARS[0]?.[0] ?? 0], [PILLARS[1]?.[1] ?? 0, ENTRANCE[1]]] as const) addSideStrip(kit, glazing, span);
  for (const span of PILLARS) addBox(kit, frame, "smoothStone", { x: middleOf(span), bottom: FLOOR - 1, top: UPPER[1], width: sizeOf(span), back: -RECESS_DEPTH, front: 0.05 });
  addRecess(kit, frame);
  addCanopy(kit, frame);
}

type Glazing = Readonly<{ span: Span; top: number; columns: number }>;

function addGlazedBay(kit: Kit, frame: FacadeFrame, { span: [left, right], top, columns }: Glazing): void {
  addCurtain(kit, frame, { left, right, bottom: FLOOR, top, columns, rows: 1, glass: "glass" });
  addBox(kit, frame, "steel", { x: (left + right) / 2, bottom: BAND[0], top: BAND[1], width: right - left, back: 0.08, front: 0.17 });
  addBox(kit, frame, "steel", { x: (left + right) / 2, bottom: -1.78, top: -1.71, width: right - left, back: 0.08, front: 0.16 });
}

function addHangingWindow(kit: Kit, frame: FacadeFrame, [from, to]: Span): void {
  const [left, right] = [from - 0.1, to + 0.1];
  const box = { x: (left + right) / 2, width: right - left, back: 0, front: 0.9 } as const;
  addBox(kit, frame, "metalPanel", { ...box, bottom: 1.9, top: 6.1 });
  const face = behind(frame, -0.88);
  addCurtain(kit, face, { left: left + 0.35, right: right - 0.35, bottom: 2.75, top: 5.65, columns: 6, rows: 1, glass: "glass" });
}

function addSideStrip(kit: Kit, frame: FacadeFrame, span: Span): void {
  addGlazedBay(kit, frame, { span, top: 1.2, columns: 1 });
  addBox(kit, frame, "smoothStone", { x: middleOf(span), bottom: 1.2, top: UPPER[0] + 0.15, width: sizeOf(span), back: 0, front: 0.2 });
  addCurtain(kit, frame, { left: span[0], right: span[1], bottom: UPPER[0] + 0.15, top: UPPER[1], columns: 1, rows: 1, glass: "glass" });
}

const DOOR_CENTER = 23.6;
export const OFFICE_DOOR_PANEL = { from: 21.72, to: 22.62 } as const;

function addRecess(kit: Kit, frame: FacadeFrame): void {
  const plane = behind(frame, RECESS_DEPTH);
  const whole = { x: middleOf(RECESS), width: sizeOf(RECESS) } as const;
  const halves: readonly Span[] = [[RECESS[0], MIDDLE[0]], [MIDDLE[1], RECESS[1]]];
  for (const span of halves) {
    addGlazedBay(kit, plane, { span, top: 1.35, columns: 3 });
    addCurtain(kit, plane, { left: span[0], right: span[1], bottom: UPPER[0], top: UPPER[1], columns: 3, rows: 1, glass: "glass" });
  }
  const solid = (material: FacadeMaterial, bottom: number, top: number, front: number): void => addBox(kit, plane, material, { ...whole, bottom, top, back: 0, front });
  solid("panel", CANOPY.top, UPPER[0], 0.3);
  solid("steel", UPPER[1] - 0.05, UPPER[1], RECESS_DEPTH);
  solid("concrete", FLOOR - 0.4, FLOOR, RECESS_DEPTH + 0.2);
  addBox(kit, plane, "steel", { x: middleOf(MIDDLE), bottom: FLOOR, top: UPPER[1], width: sizeOf(MIDDLE), back: 0, front: 0.22 });
  addGlassDoors(kit, plane, { x: DOOR_CENTER, floor: FLOOR, frameMaterial: "steel", glass: "glass" });
}

function addCanopy(kit: Kit, frame: FacadeFrame): void {
  const { span, bottom, top, reach } = CANOPY;
  addBox(kit, frame, "metalPanel", { x: middleOf(span), bottom, top, width: sizeOf(span), back: 0, front: reach });
  addBox(kit, frame, "metalPanel", { x: middleOf(RECESS), bottom, top, width: sizeOf(RECESS), back: -RECESS_DEPTH, front: 0 });
  for (let x = RECESS[0] + 0.7; x < RECESS[1]; x += 1.4) addBox(kit, frame, "interior", { x, bottom: bottom - 0.01, top: bottom, width: 0.2, back: 0.5, front: 0.7 });
  addBox(kit, frame, "steel", { x: BANNER_AT, bottom: 6.55, top: 6.6, width: 0.05, back: 0, front: 1.25 });
  addBox(kit, frame, "steel", { x: BANNER_AT, bottom: 3.05, top: 3.1, width: 0.05, back: 0, front: 1.25 });
}

const BANNER_AT = 32.6;
const officeFrame = facadeFrame(OFFICE_FRONT.start, OFFICE_FRONT.end);
export const OFFICE_LETTERS: Readonly<Record<"canopy" | "doorPanel" | "banner", Matrix4>> = {
  canopy: placedIn(officeFrame, 25.3, 1.7, CANOPY.reach + 0.03),
  doorPanel: placedIn(officeFrame, (OFFICE_DOOR_PANEL.from + OFFICE_DOOR_PANEL.to) / 2, -1.32, -RECESS_DEPTH + 0.2),
  banner: placedIn(officeFrame, BANNER_AT, 4.83, 0.7),
};
