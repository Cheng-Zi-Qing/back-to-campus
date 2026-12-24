import type { Stretch } from "./massing";
import { shaded, tintOf, writeBox } from "./meshWriter";
import type { BoxSpan, Frame, Spot, SurfaceKey, Tint, Writer, Writers } from "./meshWriter";
import { writeSashes } from "./sash";

export type FlatPorch = Readonly<{ span: Stretch & Readonly<{ front: number }>; door: number; foot: number; deck: number; beam: number; trim: Tint; wall: SurfaceKey; wallTint: Tint; tint?: Tint | undefined }>;

const ROOF = { over: 0.6, thick: 0.18, frieze: 0.28 } as const;
const PIER = { wide: 0.56, high: 0.9, cap: 0.08, foot: 0.21, head: 0.15 } as const;
const PIER_BRICK = tintOf("#7a3a2c");
const CAP_TINT = tintOf("#a39c8e");
const BESIDE_DOOR = 0.95;
const ROOM = { sill: 0.85, pier: 1, setBack: 0.08, windowTop: 2.05, windowWide: 2.1, sideWindow: 1.3 } as const;
const DOOR = { half: 0.48, high: 2.08, casing: 0.12 } as const;
const PANEL_TINT = tintOf("#8d9997");

export function taperedSpots({ left, right }: Stretch, door: number): readonly number[] {
  const [first, last] = [left + PIER.wide / 2, right - PIER.wide / 2];
  const isDoorLeft = door < (left + right) / 2;
  const beside = isDoorLeft ? door + BESIDE_DOOR : door - BESIDE_DOOR;
  return [first, ...(beside - first > 2 * PIER.wide && last - beside > 2 * PIER.wide ? [beside] : []), last];
}

export function writeTaperedPorch(writers: Writers, frame: Frame, porch: FlatPorch): void {
  const { span, door, foot, deck, beam, trim, tint } = porch;
  const [middleOut, half] = [span.front - PIER.wide / 2, PIER.wide / 2];
  for (const along of taperedSpots(span, door)) {
    const top = deck + PIER.high;
    writeBox(tint === undefined ? writers.brick : writers.paint, frame, { left: along - half, right: along + half, bottom: foot, top, back: middleOut - half, front: middleOut + half }, tint ?? PIER_BRICK);
    writeBox(writers.concrete, frame, { left: along - half - 0.04, right: along + half + 0.04, bottom: top, top: top + PIER.cap, back: middleOut - half - 0.04, front: middleOut + half + 0.04 }, CAP_TINT);
    writeTaper(writers.paint, frame, { along, out: middleOut, bottom: top + PIER.cap, top: beam, tint: trim });
  }
  writeFlatRoof(writers, frame, porch);
}

type Taper = Readonly<{ along: number; out: number; bottom: number; top: number; tint: Tint }>;

function writeTaper(writer: Writer, frame: Frame, { along, out, bottom, top, tint }: Taper): void {
  const corner = (index: number, size: number, y: number): Spot => {
    const [side, ahead] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][index % 4] ?? [0, 0];
    return frame.at(along + (side ?? 0) * size, y, out + (ahead ?? 0) * size);
  };
  for (let face = 0; face < 4; face++) writer.quad([corner(face, PIER.foot, bottom), corner(face + 1, PIER.foot, bottom), corner(face + 1, PIER.head, top), corner(face, PIER.head, top)], tint);
}

function writeFlatRoof(writers: Writers, frame: Frame, { span: { left, right, front }, beam, trim }: FlatPorch): void {
  writeBox(writers.paint, frame, { left, right, bottom: beam - ROOF.frieze, top: beam, back: front - 0.2, front }, shaded(trim, 0.95));
  for (const along of [left, right - 0.2]) writeBox(writers.paint, frame, { left: along, right: along + 0.2, bottom: beam - ROOF.frieze, top: beam, back: 0, front: front - 0.2 }, shaded(trim, 0.95));
  writeBox(writers.paint, frame, { left: left - ROOF.over, right: right + ROOF.over, bottom: beam, top: beam + ROOF.thick, back: 0, front: front + ROOF.over }, trim);
}

export function enclosedOpenings({ left, right }: Stretch, door: number): Readonly<{ window: Stretch | null; door: Stretch }> {
  const doorway = { left: door - DOOR.half, right: door + DOOR.half };
  const [from, to] = door - left > right - door ? [left + ROOM.pier, doorway.left - 0.4] : [doorway.right + 0.4, right - ROOM.pier];
  const wide = Math.min(ROOM.windowWide, to - from);
  return { door: doorway, window: wide < 1 ? null : { left: (from + to - wide) / 2, right: (from + to + wide) / 2 } };
}

export function writeEnclosedPorch(writers: Writers, frame: Frame, porch: FlatPorch): void {
  const { span, door, foot, deck, beam, trim, wall, wallTint, tint = PANEL_TINT } = porch;
  const { left, right, front } = span;
  const openings = enclosedOpenings(span, door);
  const brick = (part: BoxSpan): void => writeBox(writers[wall], frame, part, wallTint);
  const inner = front - ROOM.setBack;
  writeBox(writers.siding, frame, { left: left + ROOM.setBack, right: right - ROOM.setBack, bottom: deck, top: beam, back: 0, front: inner }, tint);
  brick({ left, right, bottom: foot, top: deck, back: 0, front });
  const sill = deck + ROOM.sill;
  const lowWalls = [{ left, right: openings.door.left - DOOR.casing }, { left: openings.door.right + DOOR.casing, right }].filter((part) => part.right > part.left);
  for (const part of lowWalls) {
    brick({ ...part, bottom: deck, top: sill, back: 0, front });
    writeBox(writers.concrete, frame, { ...part, bottom: sill, top: sill + 0.08, back: 0, front: front + 0.04 }, CAP_TINT);
  }
  for (const [from, to] of [[left, left + ROOM.pier], [Math.max(right - ROOM.pier, openings.door.right + DOOR.casing), right]] as const) brick({ left: from, right: to, bottom: deck, top: beam, back: front - 0.45, front: front + 0.01 });
  const [low, high] = [sill + 0.2, deck + ROOM.windowTop];
  if (openings.window !== null) {
    const { left: from, right: to } = openings.window;
    writeSashes(writers, frame, { middle: (from + to) / 2, width: to - from, bottom: low, top: high, out: inner, count: 2, trim });
  }
  const sideways: Frame = { at: (along, y, out) => frame.at(left - out, y, along) };
  writeSashes(writers, sideways, { middle: front / 2 - 0.1, width: ROOM.sideWindow, bottom: low, top: high, out: -ROOM.setBack, count: 2, trim });
  writeBox(writers.paint, frame, { left: openings.door.left - DOOR.casing, right: openings.door.right + DOOR.casing, bottom: deck, top: deck + DOOR.high + DOOR.casing, back: inner, front: inner + 0.05 }, trim);
  writeBox(writers.paint, frame, { ...openings.door, bottom: deck, top: deck + DOOR.high, back: inner, front: inner + 0.07 }, shaded(tint, 0.9));
  writeSashes(writers, frame, { middle: door, width: 2 * DOOR.half - 0.3, bottom: deck + 0.3, top: deck + DOOR.high - 0.2, out: inner + 0.07, count: 1, trim });
  writeFlatRoof(writers, frame, porch);
}
