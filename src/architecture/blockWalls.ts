import { isInsideRing } from "../world/rings";
import type { Ring } from "../world/rings";
import type { FacadeMaterial } from "./facade";
import type { PlanPoint } from "./parts";

export type Block = Readonly<{ name: string; outline: readonly PlanPoint[]; base: number; top: number; material?: FacadeMaterial; parapet?: number; roof?: FacadeMaterial }>;
const PARAPET = 0.4;
export const parapetOf = ({ parapet = PARAPET }: Block): number => parapet;
export const deckOf = (block: Block): number => block.top - parapetOf(block);

export type Span = readonly [bottom: number, top: number];
export type WallPiece = Readonly<{ block: Block; from: PlanPoint; to: PlanPoint; bottom: number; top: number; isCrown: boolean }>;

const PROBE = 0.03;
const SAME = 1e-4;
const THINNEST = 0.02;

const ringOfOutline = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
const lerp = (from: PlanPoint, to: PlanPoint, share: number): PlanPoint => ({ x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share });

export const outlineEdges = (outline: readonly PlanPoint[]): readonly (readonly [PlanPoint, PlanPoint])[] => outline.map((from, index) => [from, outline[(index + 1) % outline.length] ?? from]);

function cutsAlong([from, to]: readonly [PlanPoint, PlanPoint], others: readonly Block[]): readonly number[] {
  const [alongX, alongZ] = [to.x - from.x, to.z - from.z];
  const squared = alongX ** 2 + alongZ ** 2;
  const cuts = others.flatMap(({ outline }) => outlineEdges(outline).flatMap(([start, end]) => {
    const [otherX, otherZ] = [end.x - start.x, end.z - start.z];
    const cross = alongX * otherZ - alongZ * otherX;
    const corner = ((start.x - from.x) * alongX + (start.z - from.z) * alongZ) / squared;
    const near = lerp(from, to, corner);
    const touching = Math.hypot(near.x - start.x, near.z - start.z) < PROBE ? [corner] : [];
    if (Math.abs(cross) < SAME) return touching;
    const share = ((start.x - from.x) * otherZ - (start.z - from.z) * otherX) / cross;
    const beside = ((start.x - from.x) * alongZ - (start.z - from.z) * alongX) / cross;
    return beside >= -SAME && beside <= 1 + SAME ? [share, ...touching] : touching;
  }));
  const least = THINNEST / Math.sqrt(squared);
  return [0, ...cuts.filter((share) => share > least && share < 1 - least).toSorted((a, b) => a - b), 1].filter((share, index, all) => index === 0 || share - (all[index - 1] ?? 0) > least);
}

const without = (spans: readonly Span[], [low, high]: Span): readonly Span[] =>
  spans.flatMap(([bottom, top]): readonly Span[] => [[bottom, Math.min(top, low)] as const, [Math.max(bottom, high), top] as const].filter(([from, to]) => to - from > THINNEST));

function openSpans(blocks: readonly Block[], index: number, [from, to]: readonly [PlanPoint, PlanPoint]): readonly Span[] {
  const block = blocks[index];
  if (block === undefined) return [];
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const middle = lerp(from, to, 0.5);
  const out = { x: ((to.z - from.z) / long) * PROBE, z: (-(to.x - from.x) / long) * PROBE };
  return blocks.reduce<readonly Span[]>((spans, other, at) => {
    if (at === index) return spans;
    const ring = ringOfOutline(other.outline);
    const covers = isInsideRing(ring, middle.x + out.x, middle.z + out.z);
    const isSameFace = at < index && isInsideRing(ring, middle.x - out.x, middle.z - out.z);
    if (isSameFace || (covers && other.top === block.top)) return without(spans, [other.base, other.top]);
    return covers ? without(spans, [other.base, deckOf(other)]) : spans;
  }, [[block.base, block.top]]);
}

export function wallPieces(blocks: readonly Block[]): readonly WallPiece[] {
  return joined(blocks.flatMap((block, index) => outlineEdges(block.outline).flatMap((edge) => {
    const cuts = cutsAlong(edge, blocks.filter((other) => other !== block));
    const pieces = cuts.slice(1).flatMap((end, at): readonly WallPiece[] => {
      const ends = [lerp(...edge, cuts[at] ?? 0), lerp(...edge, end)] as const;
      return openSpans(blocks, index, ends).map(([bottom, top]) => ({ block, from: ends[0], to: ends[1], bottom, top, isCrown: top === block.top }));
    });
    return pieces;
  })));
}

const isStraightOn = (one: WallPiece, next: WallPiece): boolean => {
  const [oneX, oneZ, nextX, nextZ] = [one.to.x - one.from.x, one.to.z - one.from.z, next.to.x - next.from.x, next.to.z - next.from.z];
  const scale = Math.hypot(oneX, oneZ) * Math.hypot(nextX, nextZ);
  return Math.abs(oneX * nextZ - oneZ * nextX) < scale * SAME && oneX * nextX + oneZ * nextZ > 0;
};
const goesOn = (one: WallPiece, next: WallPiece): boolean =>
  Math.hypot(one.to.x - next.from.x, one.to.z - next.from.z) < PROBE && one.bottom === next.bottom && one.top === next.top && one.isCrown === next.isCrown && one.block.material === next.block.material && isStraightOn(one, next);

function joined(pieces: readonly WallPiece[]): readonly WallPiece[] {
  return pieces.reduce<readonly WallPiece[]>((done, piece) => {
    const before = done.find((one) => goesOn(one, piece));
    const after = done.find((one) => goesOn(piece, one));
    const whole = { ...piece, from: before?.from ?? piece.from, to: after?.to ?? piece.to };
    return [...done.filter((one) => one !== before && one !== after), whole];
  }, []);
}
