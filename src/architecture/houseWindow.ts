import { ExtrudeGeometry, Shape } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame, Opening } from "./parts";

export type Lights = readonly [columns: number, rows: number];
export type HouseWindow = Readonly<{ opening: Opening; kind: "hung" | "sliding" | "fixed"; lights: Lights; lowerLights?: Lights; units?: readonly number[]; post?: number; frame: FacadeMaterial; sash?: FacadeMaterial; glass?: FacadeMaterial }>;
export type WindowHead = Readonly<{ high: number; past: number; splay?: number; key?: number; out?: number }>;
export type WindowTrim = Readonly<{ opening: Opening; material: FacadeMaterial; casing?: number; head?: WindowHead; sill?: Readonly<{ high: number; past: number; out?: number }> }>;
type Pane = Readonly<{ left: number; right: number; bottom: number; top: number; back: number; lights: Lights; frame: FacadeMaterial; glass: FacadeMaterial }>;

export const HOUSE_REVEAL = 0.14;
const POST = 0.09;
const JAMB = { wide: 0.05, front: -0.03 } as const;
const STILE = 0.045;
const BAR = 0.02;
const DEEP = { stile: 0.03, bar: 0.018 } as const;
const BACK = { outer: -0.085, inner: -0.12 } as const;
const OUT = { head: 0.045, sill: 0.07, casing: 0.03 } as const;

function addPane(kit: Kit, wall: FacadeFrame, { left, right, bottom, top, back, lights: [columns, rows], frame, glass }: Pane): void {
  const [x, width] = [(left + right) / 2, right - left];
  addBox(kit, wall, glass, { x, bottom, top, width, back: back - 0.015, front: back });
  for (const side of [left + STILE / 2, right - STILE / 2]) addBox(kit, wall, frame, { x: side, bottom, top, width: STILE, back, front: back + DEEP.stile });
  for (const level of [bottom, top - STILE]) addBox(kit, wall, frame, { x, bottom: level, top: level + STILE, width: width - 2 * STILE, back, front: back + DEEP.stile });
  for (let column = 1; column < columns; column++) addBox(kit, wall, frame, { x: left + (width * column) / columns, bottom: bottom + STILE, top: top - STILE, width: BAR, back, front: back + DEEP.bar });
  for (let row = 1; row < rows; row++) {
    const level = bottom + ((top - bottom) * row) / rows;
    addBox(kit, wall, frame, { x, bottom: level - BAR / 2, top: level + BAR / 2, width: width - 2 * STILE, back, front: back + DEEP.bar - 0.004 });
  }
}

type Span = Readonly<{ left: number; right: number }>;

function unitSpans({ opening: { x, width }, units = [1], post = POST }: HouseWindow): readonly Span[] {
  const inside = width - 2 * JAMB.wide - (units.length - 1) * post;
  const whole = units.reduce((sum, unit) => sum + unit, 0);
  return units.map((unit, index) => {
    const left = x - width / 2 + JAMB.wide + index * post + (inside * units.slice(0, index).reduce((sum, before) => sum + before, 0)) / whole;
    return { left, right: left + (inside * unit) / whole };
  });
}

export function addHouseWindow(kit: Kit, wall: FacadeFrame, window: HouseWindow): void {
  const { opening: { x, bottom, width, height }, kind, lights, lowerLights = lights, frame, sash = frame, glass = "glass", post = POST } = window;
  const top = bottom + height;
  const jamb = { back: -HOUSE_REVEAL, front: JAMB.front } as const;
  for (const side of [-1, 1]) addBox(kit, wall, frame, { x: x + side * (width - JAMB.wide) / 2, bottom, top, width: JAMB.wide, ...jamb });
  for (const level of [bottom, top - JAMB.wide]) addBox(kit, wall, frame, { x, bottom: level, top: level + JAMB.wide, width: width - 2 * JAMB.wide, ...jamb });
  const [low, high, look] = [bottom + JAMB.wide, top - JAMB.wide, { frame: sash, glass }];
  const spans = unitSpans(window);
  spans.slice(1).forEach(({ left }) => addBox(kit, wall, frame, { x: left - post / 2, bottom: low, top: high, width: post, ...jamb }));
  for (const span of spans) {
    const middle = kind === "sliding" ? (span.left + span.right) / 2 : (low + high) / 2;
    if (kind === "fixed") addPane(kit, wall, { ...span, bottom: low, top: high, back: BACK.outer, lights, ...look });
    if (kind === "sliding") {
      addPane(kit, wall, { left: span.left, right: middle + STILE / 2, bottom: low, top: high, back: BACK.outer, lights, ...look });
      addPane(kit, wall, { left: middle - STILE / 2, right: span.right, bottom: low, top: high, back: BACK.inner, lights: lowerLights, ...look });
    }
    if (kind === "hung") {
      addPane(kit, wall, { ...span, bottom: middle - STILE / 2, top: high, back: BACK.outer, lights, ...look });
      addPane(kit, wall, { ...span, bottom: low, top: middle + STILE / 2, back: BACK.inner, lights: lowerLights, ...look });
    }
  }
}

export function addWindowTrim(kit: Kit, wall: FacadeFrame, { opening: { x, bottom, width, height }, material, casing = 0, head, sill }: WindowTrim): void {
  const top = bottom + height;
  if (casing > 0) for (const side of [-1, 1]) addBox(kit, wall, material, { x: x + side * (width + casing) / 2, bottom, top, width: casing, back: -0.02, front: OUT.casing });
  if (sill !== undefined) addBox(kit, wall, material, { x, bottom: bottom - sill.high, top: bottom, width: width + 2 * sill.past, back: -HOUSE_REVEAL, front: sill.out ?? OUT.sill });
  if (head === undefined) return;
  const { high, past, splay = 0, key = 0, out = OUT.head } = head;
  const half = width / 2 + past;
  const board = new Shape().moveTo(-half, 0).lineTo(half, 0).lineTo(half + splay, high).lineTo(-half - splay, high).lineTo(-half, 0);
  kit.add(material, new ExtrudeGeometry(board, { depth: out + HOUSE_REVEAL, bevelEnabled: false }), placedIn(wall, x, top, -HOUSE_REVEAL));
  if (key > 0) addBox(kit, wall, material, { x, bottom: top, top: top + high + key, width: high * 0.8, back: 0, front: out + 0.03 });
}
