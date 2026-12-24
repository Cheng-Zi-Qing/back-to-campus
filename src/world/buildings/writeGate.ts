import { shaded, tintOf, writeBox } from "./meshWriter";
import type { Frame, Tint, Writers } from "./meshWriter";
import type { Recipe } from "./recipe";
import type { DoorFoot, OpeningKind } from "./wallPlan";

type GateSpan = Readonly<{ kind: OpeningKind; left: number; right: number; foot: DoorFoot }>;
type Face = Readonly<{ left: number; right: number; bottom: number; top: number }>;

const BELOW = 0.6;
const CASING = { wide: 0.28, out: 0.16 } as const;
const DOOR_OUT = 0.05;
const PANEL_HIGH = 0.55;
const PANEL_GAP = 0.025;
const BAR = { drop: 0.12, high: 0.22, out: 0.5, thick: 0.1, side: 0.25 } as const;
const STRIPES = 12;
const VOID: Tint = tintOf("#141516");
const YELLOW: Tint = tintOf("#d8a81f");
const BLACK: Tint = tintOf("#1c1c1c");

export function writeGate(writers: Writers, recipe: Recipe, frame: Frame, { kind, left, right, foot: { bottom, top } }: GateSpan): void {
  const trim = tintOf(recipe.trim);
  const low = bottom - BELOW;
  for (const [from, to] of [[left - CASING.wide, left], [right, right + CASING.wide]] as const) writeBox(writers.paint, frame, { left: from, right: to, bottom: low, top, back: 0, front: CASING.out }, trim);
  writeBox(writers.paint, frame, { left: left - CASING.wide, right: right + CASING.wide, bottom: top, top: top + CASING.wide, back: 0, front: CASING.out }, trim);
  if (kind === "vehicleGate") writeOpenGate(writers, frame, { left, right, bottom: low, top });
  else writeRollerDoor(writers, recipe, frame, { left, right, bottom, top });
}

function flat({ at }: Frame, { left, right, bottom, top }: Face, out: number): Parameters<Writers["paint"]["quad"]>[0] {
  return [at(left, bottom, out), at(right, bottom, out), at(right, top, out), at(left, top, out)];
}

function writeOpenGate(writers: Writers, frame: Frame, face: Face): void {
  writers.void.quad(flat(frame, face, DOOR_OUT), VOID);
  const { left, right, top } = face;
  const [from, wide] = [left + BAR.side, (right - left - 2 * BAR.side) / STRIPES];
  for (let stripe = 0; stripe < STRIPES; stripe++) {
    writeBox(writers.paint, frame, { left: from + stripe * wide, right: from + (stripe + 1) * wide, bottom: top - BAR.drop - BAR.high, top: top - BAR.drop, back: BAR.out - BAR.thick, front: BAR.out }, stripe % 2 === 0 ? YELLOW : BLACK);
  }
}

function writeRollerDoor(writers: Writers, recipe: Recipe, frame: Frame, face: Face): void {
  const tint = tintOf(recipe.wall === "siding" ? "#dcdad2" : "#b4b3ad");
  const { left, right, bottom, top } = face;
  writers.paint.quad(flat(frame, { ...face, bottom: bottom - BELOW }, DOOR_OUT - 0.02), shaded(tint, 0.5));
  const panels = Math.max(1, Math.round((top - bottom) / PANEL_HIGH));
  const high = (top - bottom) / panels;
  for (let panel = 0; panel < panels; panel++) writers.paint.quad(flat(frame, { left, right, bottom: bottom + panel * high + PANEL_GAP, top: bottom + (panel + 1) * high }, DOOR_OUT), tint);
}
