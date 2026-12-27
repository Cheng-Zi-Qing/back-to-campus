export type Random = () => number;

export function createSeededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export const CAMPUS_SEED = 1847;
export type RandomStreams = (name: string) => Random;

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

const hash = (text: string, start: number): number => Array.from(text).reduce((sum, letter) => Math.imul(sum ^ (letter.codePointAt(0) ?? 0), FNV_PRIME) >>> 0, start);

export const createRandomStreams = (seed: number): RandomStreams => (name) => createSeededRandom(hash(`${seed}/${name}`, FNV_OFFSET));

export const randomBetween = (random: Random, min: number, max: number): number => min + random() * (max - min);
