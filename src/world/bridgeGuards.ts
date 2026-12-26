import type { Deck, DeckEdge } from "./bridges";
import { deckSurface } from "./deckSurface";
import { boxOutline, capped, partOf, stretch } from "./bridgeFrame";
import type { DeckFrame, Outline, Quad } from "./bridgeFrame";

const RAILING = { height: 1.1, inset: 0.08, post: 0.07, postEvery: 2.5 } as const;
const BARS = [0.35, 0.72] as const;
const PICKET = { width: 0.022, every: 0.14, foot: 0.1 } as const;
const BARRIER = { height: 0.82, foot: 0.42, head: 0.22, segment: 6, joint: 0.04 } as const;
const BARRIER_RAIL = { height: 1.06, size: 0.07, postEvery: 3 } as const;
const SEAMLESS = 0.001;
const JUNCTION = { every: 0.25, level: 0.6, shortest: 0.6 } as const;

export type Guards = Readonly<{ steel: readonly Quad[]; concrete: readonly Quad[] }>;

export function guardsOf(deck: Deck, frame: DeckFrame, others: readonly Deck[] = []): Guards {
  if (deck.kind === "rail") return { steel: [], concrete: [] };
  const { left, right } = deck.edges ?? { left: "railing", right: "railing" };
  const parts = ([[-1, left], [1, right]] as const).map(([side, edge]) => guardOf(deck, frame, { side, edge, others }));
  return { steel: parts.flatMap(({ steel }) => steel), concrete: parts.flatMap(({ concrete }) => concrete) };
}

function guardOf(deck: Deck, frame: DeckFrame, { side, edge, others }: Readonly<{ side: -1 | 1; edge: DeckEdge; others: readonly Deck[] }>): Guards {
  const hasBarrier = deck.look?.hasBarrier === true && deck.kind === "road";
  if (edge === "none" || (edge === "barrier" && !hasBarrier)) return { steel: [], concrete: [] };
  if (hasBarrier) return barrier(frame, side * (deck.width / 2 - BARRIER.foot / 2), side);
  const line = side * (deck.width / 2 - RAILING.inset);
  const railing = deck.look?.railing === "pickets" ? picketRailing : barRailing;
  return { steel: closedParts(frame, line, others).flatMap((part) => railing(part, line)), concrete: [] };
}

function closedParts(frame: DeckFrame, line: number, others: readonly Deck[]): DeckFrame[] {
  if (others.length === 0) return [frame];
  const count = Math.max(1, Math.ceil(frame.length / JUNCTION.every));
  const spots = Array.from({ length: count + 1 }, (_, index) => (index * frame.length) / count);
  const surfaces = others.map(deckSurface);
  const isOpen = spots.map((along) => {
    const [x, y, z] = frame.sectionAt(along).at(line, 0);
    return surfaces.some((surfaceAt) => Math.abs((surfaceAt(x, z) ?? Number.POSITIVE_INFINITY) - y) < JUNCTION.level);
  });
  if (!isOpen.includes(true)) return [frame];
  const starts = spots.flatMap((along, index) => (isOpen[index] === false && isOpen[index - 1] !== false ? [along] : []));
  const ends = spots.flatMap((along, index) => (isOpen[index] === false && isOpen[index + 1] !== false ? [along] : []));
  return starts.flatMap((from, index) => {
    const to = ends[index] ?? from;
    return to - from < JUNCTION.shortest ? [] : [partOf(frame, from, to)];
  });
}

function posts(frame: DeckFrame, { line, every, size, outlineHeight, foot = 0 }: Readonly<{ line: number; every: number; size: number; outlineHeight: number; foot?: number }>): Quad[] {
  const count = Math.max(1, Math.round((frame.length - size) / every));
  return Array.from({ length: count + 1 }, (_, index) => (index * (frame.length - size)) / count).flatMap((from) =>
    capped([frame.sectionAt(from), frame.sectionAt(from + size)], boxOutline(line, foot, size, outlineHeight)));
}

const bar = (frame: DeckFrame, outline: Outline): Quad[] => capped(frame.rows, outline);

function barRailing(frame: DeckFrame, line: number): Quad[] {
  return [
    ...posts(frame, { line, every: RAILING.postEvery, size: RAILING.post, outlineHeight: RAILING.height }),
    ...bar(frame, boxOutline(line, RAILING.height - 0.05, 0.08, 0.07)),
    ...BARS.flatMap((height) => bar(frame, boxOutline(line, height, 0.05, 0.05))),
  ];
}

function picketRailing(frame: DeckFrame, line: number): Quad[] {
  return [
    ...posts(frame, { line, every: RAILING.postEvery, size: RAILING.post * 1.3, outlineHeight: RAILING.height + 0.04 }),
    ...bar(frame, boxOutline(line, RAILING.height - 0.08, 0.1, 0.08)),
    ...bar(frame, boxOutline(line, PICKET.foot, 0.05, 0.05)),
    ...posts(frame, { line, every: PICKET.every, size: PICKET.width, outlineHeight: RAILING.height - PICKET.foot - 0.05, foot: PICKET.foot }),
  ];
}

function barrier(frame: DeckFrame, line: number, side: -1 | 1): Guards {
  const face = (out: number): number => line - side * out;
  const outline: Outline = [[face(-BARRIER.foot / 2), 0], [face(-BARRIER.foot / 2), BARRIER.height], [face(BARRIER.head - BARRIER.foot / 2), BARRIER.height], [face(BARRIER.foot / 2), 0]];
  const oriented = side === 1 ? outline.toReversed() : outline;
  const count = Math.max(1, Math.round(frame.length / BARRIER.segment));
  const segment = frame.length / count;
  const concrete = Array.from({ length: count }, (_, index) => index * segment).flatMap((from) => capped(stretch(frame, from + SEAMLESS, from + segment - BARRIER.joint), oriented));
  const railLine = line + (side * (BARRIER.foot - BARRIER.head)) / 2;
  const steel = [
    ...bar(frame, boxOutline(railLine, BARRIER_RAIL.height, BARRIER_RAIL.size, BARRIER_RAIL.size)),
    ...posts(frame, { line: railLine, every: BARRIER_RAIL.postEvery, size: BARRIER_RAIL.size * 0.8, outlineHeight: BARRIER_RAIL.height - BARRIER.height, foot: BARRIER.height }),
  ];
  return { steel, concrete };
}
