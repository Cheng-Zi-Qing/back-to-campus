import { requirePresent } from "../invariant";
import type { Deck } from "./bridges";

export type Spot = readonly [x: number, y: number, z: number];
export type Section = Readonly<{ along: number; at: (toRight: number, up: number) => Spot }>;
export type DeckFrame = Readonly<{ length: number; rows: readonly Section[]; sectionAt: (along: number) => Section }>;

const LEAST_TURN = 0.5;

export function deckFrame({ points }: Pick<Deck, "points">): DeckFrame {
  const steps = points.slice(1).map((to, index) => {
    const from = requirePresent(points[index], "deck point");
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    return { length, x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  });
  const travelled = points.map((_, index) => steps.slice(0, index).reduce((sum, { length }) => sum + length, 0));
  const rights = points.map((_, index) => {
    const [before, after] = [steps[index - 1] ?? steps[index], steps[index] ?? steps[index - 1]].map((step) => requirePresent(step, "deck step"));
    const [a, b] = [requirePresent(before, "deck step"), requirePresent(after, "deck step")];
    const size = Math.hypot(a.x + b.x, a.z + b.z) || 1;
    const [x, z] = [-(a.z + b.z) / size, (a.x + b.x) / size];
    const stretch = 1 / Math.max(LEAST_TURN, -x * a.z + z * a.x);
    return { x: x * stretch, z: z * stretch };
  });
  const sectionAt = (along: number): Section => {
    const next = Math.min(points.length - 1, Math.max(1, travelled.findIndex((reached) => reached >= along) === -1 ? points.length - 1 : travelled.findIndex((reached) => reached >= along)));
    const [from, to] = [requirePresent(points[next - 1], "deck point"), requirePresent(points[next], "deck point")];
    const [fromRight, toRight] = [requirePresent(rights[next - 1], "deck side"), requirePresent(rights[next], "deck side")];
    const start = travelled[next - 1] ?? 0;
    const share = (along - start) / ((travelled[next] ?? 1) - start || 1);
    const mix = (a: number, b: number): number => a + (b - a) * share;
    const [x, y, z, rightX, rightZ] = [mix(from.x, to.x), mix(from.y, to.y), mix(from.z, to.z), mix(fromRight.x, toRight.x), mix(fromRight.z, toRight.z)];
    return { along, at: (toSide, up) => [x + rightX * toSide, y + up, z + rightZ * toSide] };
  };
  return { length: travelled.at(-1) ?? 0, rows: travelled.map(sectionAt), sectionAt };
}

export type Outline = readonly (readonly [toRight: number, up: number])[];
export type Quad = readonly [Spot, Spot, Spot, Spot];

export function sweep(sections: readonly Section[], outline: Outline): Quad[] {
  const ringOf = ({ at }: Section): Spot[] => outline.map(([toRight, up]) => at(toRight, up));
  const rings = sections.map(ringOf);
  return rings.slice(1).flatMap((ring, index) => {
    const before = requirePresent(rings[index], "deck ring");
    return outline.map((_, corner): Quad => {
      const next = (corner + 1) % outline.length;
      const spot = (from: readonly Spot[], place: number): Spot => requirePresent(from[place], "ring corner");
      return [spot(before, corner), spot(before, next), spot(ring, next), spot(ring, corner)];
    });
  });
}

export function capped(sections: readonly Section[], outline: Outline): Quad[] {
  const [first, last] = [sections[0], sections.at(-1)];
  const cap = ({ at }: Section, order: Outline): Quad => {
    const [a, b, c, d] = order.map(([toRight, up]) => at(toRight, up));
    return [requirePresent(a, "cap"), requirePresent(b, "cap"), requirePresent(c, "cap"), requirePresent(d, "cap")];
  };
  if (first === undefined || last === undefined || outline.length !== 4) return sweep(sections, outline);
  return [...sweep(sections, outline), cap(first, outline.toReversed()), cap(last, outline)];
}

export const boxOutline = (toRight: number, up: number, width: number, height: number): Outline => [
  [toRight - width / 2, up], [toRight - width / 2, up + height], [toRight + width / 2, up + height], [toRight + width / 2, up],
];

export function partOf(frame: DeckFrame, from: number, to: number): DeckFrame {
  return { length: to - from, rows: stretch(frame, from, to).map((section) => ({ ...section, along: section.along - from })), sectionAt: (along) => ({ ...frame.sectionAt(from + along), along }) };
}

export function stretch(frame: DeckFrame, from: number, to: number): Section[] {
  const inside = frame.rows.filter(({ along }) => along > from && along < to);
  return [frame.sectionAt(from), ...inside, frame.sectionAt(to)];
}
