import { CylinderGeometry, ExtrudeGeometry, Matrix4, Shape, SphereGeometry } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn, turned } from "./parts";
import type { FacadeFrame } from "./parts";
import { halfRing } from "./romanesque";

export type Quoins = Readonly<{ corner: "start" | "end"; bottom: number; top: number; pitch: number; high: number; width: number; out: number; stone: FacadeMaterial }>;
export type RoundWindow = Readonly<{ x: number; y: number; radius: number; ring: number; out: number; stone: FacadeMaterial; hasBars?: boolean }>;
export type Pediment = Readonly<{ x: number; base: number; peak: number; width: number; out: number; shape: "triangle" | "arc"; stone: FacadeMaterial }>;
export type LeafColumn = Readonly<{ x: number; out: number; floor: number; top: number; radius: number; stone: FacadeMaterial }>;

const GLASS_OUT = 0.02;
const BAR = 0.045;
const CORNICE = 0.16;
const CAPITAL_SHARE = 2.5;
const LEAVES = 8;

export function quoinLevels({ bottom, top, pitch, high }: Pick<Quoins, "bottom" | "top" | "pitch" | "high">): readonly number[] {
  const count = Math.max(0, Math.floor((top - bottom - high) / pitch) + 1);
  return Array.from({ length: count }, (_, index) => bottom + index * pitch);
}

export function addQuoins(kit: Kit, frame: FacadeFrame, quoins: Quoins): void {
  const { corner, high, width, out, stone } = quoins;
  const x = corner === "start" ? (width - out) / 2 : frame.width - (width - out) / 2;
  for (const level of quoinLevels(quoins)) addBox(kit, frame, stone, { x, bottom: level, top: level + high, width: width + out, back: 0, front: out });
}

export function addRoundWindow(kit: Kit, frame: FacadeFrame, { x, y, radius, ring, out, stone, hasBars = true }: RoundWindow): void {
  const facing = new Matrix4().makeRotationX(Math.PI / 2);
  kit.add("glass", new CylinderGeometry(radius, radius, 0.02, 32), placedIn(frame, x, y, GLASS_OUT).multiply(facing));
  for (const turn of [0, Math.PI]) kit.add(stone, halfRing(radius, radius + ring, out), placedIn(frame, x, y, 0).multiply(new Matrix4().makeRotationZ(turn)));
  addBox(kit, frame, stone, { x, bottom: y + radius, top: y + radius + ring + 0.1, width: 0.24, back: 0, front: out + 0.06 });
  for (const share of hasBars ? [-0.5, 0, 0.5] : []) {
    const [offset, half] = [share * radius, radius * Math.sqrt(1 - share * share)];
    addBox(kit, frame, "sash", { x: x + offset, bottom: y - half, top: y + half, width: BAR, back: GLASS_OUT, front: GLASS_OUT + 0.05 });
    addBox(kit, frame, "sash", { x, bottom: y + offset - BAR / 2, top: y + offset + BAR / 2, width: 2 * half, back: GLASS_OUT, front: GLASS_OUT + 0.05 });
  }
}

function pedimentShape({ width, base, peak, shape }: Pick<Pediment, "width" | "base" | "peak" | "shape">, inset: number): Shape {
  const half = width / 2 - inset * 1.8;
  const [low, high] = [base + (inset > 0 ? CORNICE : 0), peak - inset];
  const outline = new Shape().moveTo(-half, low).lineTo(half, low);
  if (shape === "triangle") return outline.lineTo(0, high).lineTo(-half, low);
  const rise = high - low;
  const radius = (half * half + rise * rise) / (2 * rise);
  const spread = Math.asin(half / radius);
  return outline.absarc(0, high - radius, radius, Math.PI / 2 - spread, Math.PI / 2 + spread, false);
}

export function addPediment(kit: Kit, frame: FacadeFrame, pediment: Pediment): void {
  const { x, base, width, out, stone } = pediment;
  const rim = pedimentShape(pediment, 0);
  rim.holes.push(pedimentShape(pediment, CORNICE));
  kit.add(stone, new ExtrudeGeometry(rim, { depth: out, bevelEnabled: false, curveSegments: 24 }), placedIn(frame, x, 0, 0));
  kit.add(stone, new ExtrudeGeometry(pedimentShape(pediment, CORNICE / 2), { depth: out * 0.4, bevelEnabled: false, curveSegments: 24 }), placedIn(frame, x, 0, 0));
  addBox(kit, frame, stone, { x, bottom: base - 0.12, top: base, width: width - 0.2, back: 0, front: out * 0.7 });
}

export function addLeafColumn(kit: Kit, frame: FacadeFrame, { x, out, floor, top, radius, stone }: LeafColumn): void {
  const high = radius * CAPITAL_SHARE;
  const neck = top - high;
  const at = (level: number): Matrix4 => placedIn(frame, x, level, out);
  addBox(kit, frame, stone, { x, bottom: floor, top: floor + 0.18, width: 2.7 * radius, back: out - 1.35 * radius, front: out + 1.35 * radius });
  kit.add(stone, turned([[radius * 1.3, 0.18], [radius * 1.32, 0.26], [radius * 1.12, 0.34], [radius * 1.18, 0.42], [radius, 0.48], [radius, (neck - floor) * 0.35], [radius * 0.86, neck - floor], [radius * 0.94, neck - floor + 0.05], [radius * 0.84, neck - floor + 0.1], [radius * 0.86, neck - floor + high * 0.6], [radius * 1.2, neck - floor + high * 0.88]], 28), at(floor));
  addBox(kit, frame, stone, { x, bottom: top - high * 0.14, top, width: 2.6 * radius, back: out - 1.3 * radius, front: out + 1.3 * radius });
  for (const { level, reach, size, shift } of [{ level: 0.3, reach: 0.98, size: 0.3, shift: 0 }, { level: 0.58, reach: 1.06, size: 0.32, shift: 0.5 }]) {
    for (let leaf = 0; leaf < LEAVES; leaf++) {
      const angle = ((leaf + shift) / LEAVES) * Math.PI * 2;
      const placement = at(neck + level * high).multiply(new Matrix4().makeRotationY(angle)).multiply(new Matrix4().makeTranslation(0, 0, reach * radius)).multiply(new Matrix4().makeScale(size * radius, 0.24 * high, 0.22 * radius));
      kit.add(stone, new SphereGeometry(1, 8, 6), placement);
    }
  }
}

export type ModillionCornice = Readonly<{ eaves: number; stone: FacadeMaterial }>;
const MODILLION = { spacing: 0.66, wide: 0.24, low: 0.66, high: 0.3, out: 0.5 } as const;
export const CORNICE_REACH = { down: 1.25, out: 0.64 } as const;

export function addModillionCornice(kit: Kit, frame: FacadeFrame, { eaves, stone }: ModillionCornice): void {
  const band = (down: number, up: number, front: number): void => addBox(kit, frame, stone, { x: frame.width / 2, bottom: eaves - down, top: eaves - up, width: frame.width + 2 * front, back: 0, front });
  band(CORNICE_REACH.down, 0.8, 0.07);
  band(0.8, MODILLION.low, 0.16);
  band(MODILLION.high, 0.12, MODILLION.out + 0.06);
  band(0.12, 0, CORNICE_REACH.out);
  const count = Math.max(1, Math.round(frame.width / MODILLION.spacing));
  for (let index = 0; index < count; index++) addBox(kit, frame, stone, { x: ((index + 0.5) * frame.width) / count, bottom: eaves - MODILLION.low, top: eaves - MODILLION.high, width: MODILLION.wide, back: 0, front: MODILLION.out });
}
