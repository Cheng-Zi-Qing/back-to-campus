import type { Deck } from "./bridges";
import { boxOutline, capped, stretch } from "./bridgeFrame";
import type { DeckFrame, Outline, Quad, Section } from "./bridgeFrame";

export const DECK_DEPTH = 0.9;
const LONGEST_SPAN = 34;
const LOWEST_CLEARANCE = 2.2;
const PIER = { thickness: 1.4, narrower: 0.6, footing: 1.5 } as const;
const ARCH = { crown: 0.5, springing: 1, above: 0.7, steps: 16 } as const;
const SPANDREL = { every: 3, thickness: 0.45, least: 0.7 } as const;

type Below = Readonly<{ heightAt: (x: number, z: number) => number; waterLevel: number }>;

export function supportsOf(deck: Deck, frame: DeckFrame, below: Below): Quad[] {
  const spans = deck.look?.arches ?? (deck.look?.piers === undefined ? Math.ceil(frame.length / LONGEST_SPAN) : deck.look.piers + 1);
  const piers = Array.from({ length: spans - 1 }, (_, index) => ((index + 1) * frame.length) / spans).filter((along) => clearanceAt(frame, along, below) > LOWEST_CLEARANCE);
  const arches = deck.look?.arches === undefined ? [] : Array.from({ length: spans }, (_, index) => archOf(deck, frame, { from: (index * frame.length) / spans, to: ((index + 1) * frame.length) / spans, springing: below.waterLevel + ARCH.above })).flat();
  return [...piers.flatMap((along) => pierOf(deck, frame, { along, below })), ...arches];
}

function clearanceAt(frame: DeckFrame, along: number, { heightAt }: Below): number {
  const [x, y, z] = frame.sectionAt(along).at(0, -DECK_DEPTH);
  return y - heightAt(x, z);
}

function pierOf({ width }: Deck, frame: DeckFrame, { along, below }: Readonly<{ along: number; below: Below }>): Quad[] {
  const [x, top, z] = frame.sectionAt(along).at(0, -DECK_DEPTH);
  const drop = top - Math.min(below.heightAt(x, z), below.waterLevel) + PIER.footing;
  return capped([frame.sectionAt(along - PIER.thickness / 2), frame.sectionAt(along + PIER.thickness / 2)], boxOutline(0, -DECK_DEPTH - drop, width - PIER.narrower, drop));
}

function archOf({ width }: Deck, frame: DeckFrame, { from, to, springing }: Readonly<{ from: number; to: number; springing: number }>): Quad[] {
  const thicknessAt = (rise: number): number => ARCH.springing + (ARCH.crown - ARCH.springing) * rise;
  const sectionOf = (share: number): Readonly<{ section: Section; top: number; bottom: number }> => {
    const section = frame.sectionAt(from + (to - from) * share);
    const deckHeight = section.at(0, 0)[1];
    const rise = 1 - (2 * share - 1) ** 2;
    const crown = deckHeight - DECK_DEPTH;
    const top = springing + (crown - springing) * rise - deckHeight;
    return { section, top, bottom: top - thicknessAt(rise) };
  };
  const ribs = Array.from({ length: ARCH.steps }, (_, step) => [sectionOf(step / ARCH.steps), sectionOf((step + 1) / ARCH.steps)] as const).flatMap(([a, b]) => slantedBox(a, b, width - PIER.narrower));
  const count = Math.floor((to - from) / SPANDREL.every);
  const walls = Array.from({ length: count + 1 }, (_, index) => sectionOf(index / count)).filter(({ top }) => -DECK_DEPTH - top > SPANDREL.least).flatMap(({ section, top }) =>
    capped(stretch(frame, Math.max(0, section.along - SPANDREL.thickness / 2), Math.min(frame.length, section.along + SPANDREL.thickness / 2)), boxOutline(0, top - ARCH.crown, width - PIER.narrower * 2, -DECK_DEPTH - top + ARCH.crown)));
  return [...ribs, ...walls];
}

type Slice = Readonly<{ section: Section; top: number; bottom: number }>;

function slantedBox(a: Slice, b: Slice, width: number): Quad[] {
  const outlineOf = ({ top, bottom }: Slice): Outline => boxOutline(0, bottom, width, top - bottom);
  const [from, to] = [a, b].map((slice) => outlineOf(slice).map(([toRight, up]) => slice.section.at(toRight, up)));
  if (from === undefined || to === undefined) return [];
  return from.flatMap((spot, corner) => {
    const next = (corner + 1) % from.length;
    const [fromNext, toNext, toSame] = [from[next], to[next], to[corner]];
    return fromNext === undefined || toNext === undefined || toSame === undefined ? [] : [[spot, fromNext, toNext, toSame] as const];
  });
}
