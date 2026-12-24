import { ExtrudeGeometry, Matrix4, Shape, TorusGeometry } from "three";
import { addPlane } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, placedIn, quadsGeometry, turned } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";
import { requirePresent } from "../invariant";

export type Loft = Readonly<{ lower: readonly PlanPoint[]; upper: readonly PlanPoint[]; bottom: number; top: number; material: FacadeMaterial }>;

export function addLoft(kit: Kit, { lower, upper, bottom, top, material }: Loft): void {
  const quads = lower.map((from, index) => {
    const next = (index + 1) % lower.length;
    const [to, fromAbove, toAbove] = [requirePresent(lower[next], "next lower corner"), requirePresent(upper[index], "upper corner"), requirePresent(upper[next], "next upper corner")];
    return [[to.x, bottom, to.z], [from.x, bottom, from.z], [fromAbove.x, top, fromAbove.z], [toAbove.x, top, toAbove.z]] as const;
  });
  kit.add(material, quadsGeometry(quads));
  addPlane(kit, { outline: lower, height: bottom, material, facing: "down" });
  addPlane(kit, { outline: upper, height: top, material, facing: "up" });
}

const TURRET_SIDES = 8;

export function octagonAt({ x, z }: PlanPoint, radius: number): readonly PlanPoint[] {
  return Array.from({ length: TURRET_SIDES }, (_, index) => {
    const turn = ((index + 0.5) * 2 * Math.PI) / TURRET_SIDES;
    return { x: x + radius * Math.cos(turn), z: z + radius * Math.sin(turn) };
  });
}

export type Turret = Readonly<{ center: PlanPoint; radius: number; foot: number; courses: readonly number[]; neck: number; crown: number; tip: number; stone: FacadeMaterial; trim: FacadeMaterial; cap: FacadeMaterial }>;

const COURSE = { high: 0.24, out: 0.13 } as const;
const CROWN_FLARE = 1.12;
const FLUTE = { wide: 0.12, deep: 0.05 } as const;
const ONION = [[0.98, 0], [1.08, 0.12], [1.1, 0.24], [0.98, 0.38], [0.7, 0.5], [0.3, 0.6], [0.12, 0.66], [0.1, 0.78], [0.2, 0.83], [0.2, 0.88], [0.07, 0.92], [0, 1]] as const;

export function addDomedTurret(kit: Kit, { center, radius, foot, courses, neck, crown, tip, stone, trim, cap }: Turret): void {
  const body = octagonAt(center, radius);
  addLoft(kit, { lower: body, upper: body, bottom: foot, top: neck, material: stone });
  for (const level of [...courses, neck]) {
    const wide = octagonAt(center, radius + COURSE.out);
    addLoft(kit, { lower: wide, upper: wide, bottom: level, top: level + COURSE.high * 0.6, material: trim });
    addLoft(kit, { lower: wide, upper: body, bottom: level + COURSE.high * 0.6, top: level + COURSE.high, material: trim });
  }
  const flared = octagonAt(center, radius * CROWN_FLARE);
  addLoft(kit, { lower: octagonAt(center, radius * 0.94), upper: flared, bottom: neck, top: crown, material: stone });
  addCrownPanels(kit, { center, radius, neck, crown, trim });
  kit.add(cap, turned(ONION.map(([share, level]) => [share * radius, level * (tip - crown)] as const), 2 * TURRET_SIDES), new Matrix4().makeTranslation(center.x, crown, center.z));
}

function addCrownPanels(kit: Kit, { center, radius, neck, crown, trim }: Pick<Turret, "center" | "radius" | "neck" | "crown" | "trim">): void {
  const corners = octagonAt(center, radius * 1.03);
  corners.forEach((from, index) => {
    const frame = facadeFrame(from, requirePresent(corners[(index + 1) % corners.length], "next turret corner"));
    const [middle, high] = [frame.width / 2, crown - neck];
    const outline = new Shape().moveTo(0, 0).lineTo(frame.width, 0).lineTo(frame.width, high).lineTo(0, high).lineTo(0, 0);
    outline.holes.push(new Shape().moveTo(FLUTE.wide, high * 0.22).lineTo(frame.width - FLUTE.wide, high * 0.22).lineTo(frame.width - FLUTE.wide, high * 0.62).lineTo(middle, high * 0.85).lineTo(FLUTE.wide, high * 0.62).lineTo(FLUTE.wide, high * 0.22));
    kit.add(trim, new ExtrudeGeometry(outline, { depth: FLUTE.deep, bevelEnabled: false }), placedIn(frame, 0, neck, 0));
  });
}

export type Canted = Readonly<{ x: number; width: number; depth: number; cant: number }>;

export function cantedOutline(frame: FacadeFrame, { x, width, depth, cant }: Canted, out = 0): readonly PlanPoint[] {
  const half = width / 2 + out;
  const corners = [[half, -0.05], [half - cant, depth + out], [cant - half, depth + out], [-half, -0.05]] as const;
  return corners.map(([aside, forward]) => {
    const { elements } = placedIn(frame, x + aside, 0, forward);
    return { x: requirePresent(elements[12], "corner x"), z: requirePresent(elements[14], "corner z") };
  });
}

export type Corbel = Readonly<{ bay: Canted; bottom: number; top: number; steps: number; material: FacadeMaterial }>;
const LEAST_CORBEL = 0.45;

export function addSteppedCorbel(kit: Kit, frame: FacadeFrame, { bay, bottom, top, steps, material }: Corbel): void {
  const sized = (share: number): Canted => ({ ...bay, width: bay.width * (0.55 + 0.45 * share), depth: bay.depth * share, cant: bay.cant * share });
  for (let step = 0; step < steps; step++) {
    const [low, high] = [step, step + 1].map((count) => LEAST_CORBEL + ((1 - LEAST_CORBEL) * count) / steps) as [number, number];
    const [from, to] = [bottom + ((top - bottom) * step) / steps, bottom + ((top - bottom) * (step + 1)) / steps];
    const middle = (from + to) / 2;
    addLoft(kit, { lower: cantedOutline(frame, sized(low)), upper: cantedOutline(frame, sized(high)), bottom: from, top: middle, material });
    addLoft(kit, { lower: cantedOutline(frame, sized(high)), upper: cantedOutline(frame, sized(high)), bottom: middle, top: to, material });
  }
}

export type Shield = Readonly<{ x: number; y: number; height: number; stone: FacadeMaterial; hasScrolls?: boolean }>;

export function addShield(kit: Kit, frame: FacadeFrame, { x, y, height, stone, hasScrolls = false }: Shield): void {
  const [half, low] = [height * 0.36, -height / 2];
  const outline = new Shape().moveTo(-half, height / 2).lineTo(half, height / 2).lineTo(half, 0).quadraticCurveTo(half * 0.9, low * 0.6, 0, low).quadraticCurveTo(-half * 0.9, low * 0.6, -half, 0).lineTo(-half, height / 2);
  const relief = height * 0.12;
  kit.add(stone, new ExtrudeGeometry(outline, { depth: relief, bevelEnabled: true, bevelSize: relief / 2, bevelThickness: relief / 2, bevelSegments: 2 }), placedIn(frame, x, y, 0));
  if (!hasScrolls) return;
  for (const side of [-1, 1]) {
    for (const [aside, level, size] of [[0.62, 0.22, 0.2], [0.9, 0.05, 0.14], [0.6, -0.2, 0.15]] as const) {
      kit.add(stone, new TorusGeometry(height * size, height * 0.055, 6, 14), placedIn(frame, x + side * aside * height, y + level * height, height * 0.04));
    }
  }
}
