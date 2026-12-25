import { ExtrudeGeometry, Path, Shape } from "three";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { placedIn } from "./parts";
import type { FacadeFrame } from "./parts";

export type Brow = "arch" | "flat" | "keystone" | "none";
export type BrowedWindow = Readonly<{ x: number; sill: number; head: number; width: number; lights: number; transom: number; brow: Brow; filling?: "glass" | "louver" }>;
export type BrowedWall = Readonly<{ foot: number; top: number; wall: FacadeMaterial; stone: FacadeMaterial; frameMaterial?: FacadeMaterial; reveal?: number; windows: readonly BrowedWindow[] }>;
type Segment = Readonly<{ half: number; rise: number; base: number }>;

const REVEAL = 0.24;
const FAN = { blocks: 7, gap: 0.05, high: 0.78, out: 0.045, key: 0.34, keyOut: 0.16, splay: 0.36 } as const;
const RISE = 0.24;
const GLASS_THICK = 0.03;
const BAR = { edge: 0.09, middle: 0.13, rail: 0.07, out: 0.08 } as const;
const SILL = { high: 0.13, past: 0.14, out: 0.12 } as const;
const VOUSSOIRS = { high: 0.34, out: 0.03 } as const;
const HOOD = { high: 0.17, out: 0.14, past: 0.24, drop: 0.42 } as const;
const LINTEL = { high: 0.44, cap: 0.13, past: 0.3, ear: 0.5, earWide: 0.2, out: 0.1, capOut: 0.18 } as const;
const LOUVER = { pitch: 0.13, thick: 0.05 } as const;

const riseOf = ({ brow, width }: Pick<BrowedWindow, "brow" | "width">): number => (brow === "arch" || brow === "keystone" ? RISE * Math.min(1.25, Math.max(0.8, width / 1.4)) : 0);

export function headOfBrow({ brow, head }: BrowedWindow): number {
  if (brow === "none") return head;
  if (brow === "keystone") return head + FAN.high;
  return head + (brow === "arch" ? VOUSSOIRS.high + HOOD.high : LINTEL.high + LINTEL.cap);
}

function arc<Line extends Path>(line: Line, { half, rise, base }: Segment, isBack = false): Line {
  const steps = 14;
  for (let step = 0; step <= steps; step++) {
    const across = (isBack ? 1 : -1) * (1 - (2 * step) / steps);
    line.lineTo(across * half, base + rise * (1 - across ** 2));
  }
  return line;
}

function hole({ width, sill, head, brow }: BrowedWindow, x = 0): Path {
  const [half, rise] = [width / 2, riseOf({ brow, width })];
  const line = new Path().moveTo(x - half, sill).lineTo(x + half, sill);
  for (const { x: across, y } of arc(new Path().moveTo(half, head - rise), { half, rise, base: head - rise }, true).getPoints()) line.lineTo(x + across, y);
  return line.lineTo(x - half, sill) as Path;
}

export function addBrowedWall(kit: Kit, frame: FacadeFrame, { foot, top, wall, stone, frameMaterial = "sash", reveal = REVEAL, windows }: BrowedWall): void {
  const face = new Shape().moveTo(0, foot).lineTo(frame.width, foot).lineTo(frame.width, top).lineTo(0, top).lineTo(0, foot);
  face.holes.push(...windows.map((window) => hole(window, window.x)));
  kit.add(wall, new ExtrudeGeometry(face, { depth: reveal, bevelEnabled: false }), placedIn(frame, 0, 0, -reveal));
  windows.forEach((window, index) => {
    addSashes(kit, frame, { window, frameMaterial, pane: GLASS_THICK - reveal, hasBlind: index % 4 === 1 });
    addBox(kit, frame, stone, { x: window.x, bottom: window.sill - SILL.high, top: window.sill, width: window.width + 2 * SILL.past, back: -0.1, front: SILL.out });
    if (window.brow === "arch") addArchBrow(kit, frame, { window, wall, stone });
    if (window.brow === "keystone") addKeystoneFan(kit, frame, { window, stone });
    if (window.brow === "flat") addFlatBrow(kit, frame, { window, stone });
  });
}

function addSashes(kit: Kit, frame: FacadeFrame, { window, frameMaterial, pane, hasBlind }: Readonly<{ window: BrowedWindow; frameMaterial: FacadeMaterial; pane: number; hasBlind: boolean }>): void {
  const { x, sill, head, width, lights, transom, brow, filling = "glass" } = window;
  const isCurved = riseOf({ brow, width }) > 0;
  kit.add(filling === "louver" ? "darkRoof" : "glass", new ExtrudeGeometry(new Shape(hole(window).getPoints()), { depth: GLASS_THICK, bevelEnabled: false }), placedIn(frame, x, 0, pane - GLASS_THICK));
  const [shoulder, light] = [head - riseOf({ brow, width }), width / lights];
  const bar = (bottom: number, top: number, spot: Readonly<{ x: number; width: number }>): void => addBox(kit, frame, frameMaterial, { ...spot, bottom, top, back: pane, front: pane + BAR.out });
  for (const side of [-1, 1]) bar(sill, shoulder, { x: x + (side * (width - BAR.edge)) / 2, width: BAR.edge });
  for (let post = 1; post < lights; post++) bar(sill, head - 0.02, { x: x - width / 2 + post * light, width: BAR.middle });
  const meeting = (sill + shoulder - transom) / 2;
  const rails = filling === "louver" ? [] : [meeting, ...(transom > 0 ? [shoulder - transom] : [])];
  for (const level of rails) bar(level - BAR.rail / 2, level + BAR.rail / 2, { x, width: width - 2 * BAR.edge });
  bar(sill, sill + BAR.rail, { x, width: width - 2 * BAR.edge });
  if (isCurved) kit.add(frameMaterial, crescent({ half: width / 2, rise: riseOf({ brow, width }), base: shoulder }, -BAR.edge, BAR.out), placedIn(frame, x, 0, pane));
  else bar(head - BAR.rail, head, { x, width: width - 2 * BAR.edge });
  if (filling === "louver") for (let level = sill + LOUVER.pitch; level < head - LOUVER.pitch; level += LOUVER.pitch) bar(level, level + LOUVER.thick, { x, width: width - 2 * BAR.edge });
  else if (hasBlind) addBox(kit, frame, "blind", { x, bottom: meeting + 0.3, top: shoulder - transom - BAR.rail / 2, width: width - 2 * BAR.edge, back: pane, front: pane + 0.02 });
}

function crescent({ half, rise, base }: Segment, high: number, depth: number): ExtrudeGeometry {
  const spread = 1 + Math.max(0, high) / (3 * half);
  const inner = { half, rise, base };
  const outer = { half: half * spread, rise, base: base + high };
  const ring = arc(new Shape().moveTo(-inner.half, base), inner);
  return new ExtrudeGeometry(arc(ring, outer, true), { depth, bevelEnabled: false });
}

function addArchBrow(kit: Kit, frame: FacadeFrame, { window: { x, width, head, brow }, wall, stone }: Readonly<{ window: BrowedWindow; wall: FacadeMaterial; stone: FacadeMaterial }>): void {
  const rise = riseOf({ brow, width });
  const base = head - rise;
  kit.add(wall, crescent({ half: width / 2, rise, base }, VOUSSOIRS.high, VOUSSOIRS.out), placedIn(frame, x, 0, 0));
  const half = width / 2 + HOOD.past;
  kit.add(stone, crescent({ half, rise, base: base + VOUSSOIRS.high }, HOOD.high, HOOD.out), placedIn(frame, x, 0, 0));
  for (const side of [-1, 1]) {
    const middle = x + side * (half - 0.02);
    addBox(kit, frame, stone, { x: middle, bottom: base + VOUSSOIRS.high - HOOD.drop, top: base + VOUSSOIRS.high + 0.06, width: 0.2, back: 0, front: HOOD.out - 0.02 });
    addBox(kit, frame, stone, { x: middle, bottom: base + VOUSSOIRS.high - HOOD.drop - 0.1, top: base + VOUSSOIRS.high - HOOD.drop, width: 0.26, back: 0, front: HOOD.out });
  }
}

function addKeystoneFan(kit: Kit, frame: FacadeFrame, { window: { x, width, head, brow }, stone }: Readonly<{ window: BrowedWindow; stone: FacadeMaterial }>): void {
  const rise = riseOf({ brow, width });
  const [half, top] = [width / 2, head + FAN.high];
  const under = (across: number): number => head - rise * across ** 2 + 0.03;
  const block = (from: number, to: number): Shape => new Shape().moveTo(from * half, under(from)).lineTo(to * half, under(to)).lineTo(to * (half + FAN.splay), top).lineTo(from * (half + FAN.splay), top).lineTo(from * half, under(from));
  const step = 2 / FAN.blocks;
  for (let index = 0; index < FAN.blocks; index++) {
    const from = -1 + index * step + FAN.gap / 2;
    kit.add(stone, new ExtrudeGeometry(block(from, from + step - FAN.gap), { depth: FAN.out, bevelEnabled: false }), placedIn(frame, x, 0, 0));
  }
  const key = FAN.key / 2;
  kit.add(stone, new ExtrudeGeometry(new Shape().moveTo(-key * 0.7, head - 0.02).lineTo(key * 0.7, head - 0.02).lineTo(key, top).lineTo(-key, top).lineTo(-key * 0.7, head - 0.02), { depth: FAN.keyOut, bevelEnabled: false }), placedIn(frame, x, 0, 0));
}

function addFlatBrow(kit: Kit, frame: FacadeFrame, { window: { x, width, head }, stone }: Readonly<{ window: BrowedWindow; stone: FacadeMaterial }>): void {
  const wide = width + 2 * LINTEL.past;
  addBox(kit, frame, stone, { x, bottom: head, top: head + LINTEL.high, width: wide - 0.08, back: 0, front: LINTEL.out });
  addBox(kit, frame, stone, { x, bottom: head + LINTEL.high, top: head + LINTEL.high + LINTEL.cap, width: wide, back: 0, front: LINTEL.capOut });
  for (const side of [-1, 1]) addBox(kit, frame, stone, { x: x + side * (wide / 2 - 0.04 - LINTEL.earWide / 2), bottom: head - LINTEL.ear + 0.2, top: head, width: LINTEL.earWide, back: 0, front: LINTEL.out });
}
