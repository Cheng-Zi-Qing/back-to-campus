import { randomBetween } from "../random";
import type { Random } from "../random";
import type { Outline } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type RockFace = Readonly<{
  toe: Outline; into: PlanPoint; reach: number; bottom: number; top: (share: number) => number; groundAt: (spot: PlanPoint) => number; random: Random; tones: readonly FacadeMaterial[];
}>;
type Corner = readonly [number, number, number];
export type RockSpot = PlanPoint & Readonly<{ y: number }>;

const BED = { high: 0.27, long: 0.9, uneven: 0.12 } as const;
const PROUD = { least: 0.3, ledge: 0.4, crumble: 0.22 } as const;
const SUNK = 0.6;
const MARCH_METERS = 0.2;

const toCorner = ({ x, y, z }: RockSpot): Corner => [x, y, z];

function spotsAlong(toe: Outline): readonly PlanPoint[] {
  const legs = toe.slice(1).flatMap((to, index) => {
    const from = toe[index];
    if (from === undefined) return [];
    const count = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / BED.long));
    return Array.from({ length: count }, (_, step) => ({ x: from.x + ((to.x - from.x) * step) / count, z: from.z + ((to.z - from.z) * step) / count }));
  });
  return [...legs, ...toe.slice(-1)];
}

function earthDepth({ into, reach, groundAt }: RockFace, start: PlanPoint, y: number): number {
  const steps = Math.ceil(reach / MARCH_METERS);
  const hit = Array.from({ length: steps }, (_, step) => step * MARCH_METERS).find((depth) => groundAt({ x: start.x + into.x * depth, z: start.z + into.z * depth }) >= y);
  return hit ?? reach;
}

export function rockGrid(face: RockFace): readonly (readonly RockSpot[])[] {
  const { toe, into, bottom, top, random } = face;
  const starts = spotsAlong(toe);
  const tops = starts.map((_, index) => top(index / (starts.length - 1)));
  const rows = Math.ceil((Math.max(...tops) - bottom) / BED.high);
  const ledges = Array.from({ length: rows + 1 }, () => random() * PROUD.ledge);
  return starts.map((start, column) => {
    const crest = tops[column] ?? bottom;
    return ledges.map((ledge, row) => {
      const isRim = column === 0 || column === starts.length - 1 || row === 0 || row === rows || bottom + row * BED.high >= crest;
      const y = isRim ? Math.min(bottom + row * BED.high, crest) : Math.min(bottom + row * BED.high + randomBetween(random, -BED.uneven, BED.uneven) / 2, crest);
      const out = isRim ? -SUNK : PROUD.least + ledge + random() * PROUD.crumble;
      const depth = earthDepth(face, start, y) - out;
      return { x: start.x + into.x * depth, y, z: start.z + into.z * depth };
    });
  });
}

export function addRockFace(kit: Kit, face: RockFace): void {
  const { tones, random } = face;
  const grid = rockGrid(face);
  const quads = grid.slice(1).flatMap((right, index) => right.slice(1).flatMap((topRight, row) => {
    const left = grid[index];
    const [bottomRight, bottomLeft, topLeft] = [right[row], left?.[row], left?.[row + 1]];
    if (bottomRight === undefined || bottomLeft === undefined || topLeft === undefined) return [];
    return [{ tone: tones[Math.floor(random() * tones.length)], corners: [bottomLeft, bottomRight, topRight, topLeft].map(toCorner) as unknown as readonly [Corner, Corner, Corner, Corner] }];
  }));
  for (const material of tones) {
    const own = quads.filter(({ tone }) => tone === material).map(({ corners }) => corners);
    if (own.length > 0) kit.add(material, quadsGeometry(own));
  }
}
