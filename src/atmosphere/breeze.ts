import { createSeededRandom, randomBetween } from "../random";
import type { Random } from "../random";

const SPELL_SECONDS = 54;
const FIRST_PAUSE = [14, 20] as const;
const SECOND_PAUSE = [34, 40] as const;
const STRENGTHS = [[0.8, 0.96], [0.5, 0.78], [0.08, 0.18]] as const;
const RISE_SECONDS = [7, 10] as const;
const FALL_SECONDS = [10, 15] as const;
const RUFFLE = { seconds: 2.2, share: 0.05 } as const;
const VEER = { seconds: 19, radians: 0.5 } as const;
const STREAMS = { spells: 7919, ruffle: 104729, veer: 1299709 } as const;

type Gust = Readonly<{ start: number; rise: number; fall: number; strength: number }>;

const eased = (share: number): number => share * share * (3 - 2 * share);
const randomFor = (seed: number, stream: number, turn: number): Random => createSeededRandom(Math.imul(seed ^ stream, 0x9e3779b1) + Math.imul(turn, stream));

function shuffled<Item>(items: readonly Item[], random: Random): Item[] {
  return items.map((item) => ({ item, order: random() })).toSorted((a, b) => a.order - b.order).map(({ item }) => item);
}

function gustsOf(spell: number, seed: number): Gust[] {
  const random = randomFor(seed, STREAMS.spells, spell);
  const edges = [0, randomBetween(random, ...FIRST_PAUSE), randomBetween(random, ...SECOND_PAUSE), SPELL_SECONDS];
  return shuffled(STRENGTHS, random).map(([weakest, strongest], index) => {
    const [from = 0, to = SPELL_SECONDS] = edges.slice(index, index + 2);
    const rise = randomBetween(random, ...RISE_SECONDS);
    return {
      start: spell * SPELL_SECONDS + randomBetween(random, from, to - rise),
      rise,
      fall: randomBetween(random, ...FALL_SECONDS),
      strength: randomBetween(random, weakest, strongest),
    };
  });
}

function pushOf({ start, rise, fall, strength }: Gust, seconds: number): number {
  const since = seconds - start;
  if (since <= 0 || since >= rise + fall) return 0;
  return strength * eased(since < rise ? since / rise : 1 - (since - rise) / fall);
}

function wander(seconds: number, stream: number, { seed, every }: Readonly<{ seed: number; every: number }>): number {
  const turn = Math.floor(seconds / every);
  const [from, to] = [turn, turn + 1].map((at) => randomFor(seed, stream, at)() * 2 - 1);
  return (from ?? 0) + ((to ?? 0) - (from ?? 0)) * eased(seconds / every - turn);
}

export function breezeAt(seconds: number, seed = 0): number {
  const spell = Math.floor(seconds / SPELL_SECONDS);
  const push = Math.max(...[spell - 1, spell].flatMap((at) => gustsOf(at, seed)).map((gust) => pushOf(gust, seconds)));
  return Math.min(1, push * (1 + RUFFLE.share * wander(seconds, STREAMS.ruffle, { seed, every: RUFFLE.seconds })));
}

export const veerAt = (seconds: number, seed = 0): number => VEER.radians * wander(seconds, STREAMS.veer, { seed, every: VEER.seconds });
