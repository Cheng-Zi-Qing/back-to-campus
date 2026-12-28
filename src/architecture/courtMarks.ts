import type { Ring } from "../world/rings";

export type Spot = readonly [along: number, across: number];
export type Band = readonly [from: number, to: number];
export type Area = Readonly<{ kind: "area"; ink: string; along: Band; across: Band }>;
export type Stroke = Readonly<{ kind: "stroke"; ink: string; path: readonly Spot[]; wide: number }>;
export type Fill = Readonly<{ kind: "fill"; ink: string; outline: readonly Spot[] }>;
export type Word = Readonly<{ kind: "word"; ink: string; text: string; at: Spot; turn: number; size: Readonly<{ wide: number; high: number }>; slant: number }>;
export type CourtMark = Area | Stroke | Fill | Word;
export type CourtSize = Readonly<{ long: number; wide: number }>;
export type CourtPlace = Readonly<{ x: number; z: number; turn: number }>;

const ARC_STEPS = 64;

export function toWorld({ x, z, turn }: CourtPlace, [along, across]: Spot): readonly [x: number, z: number] {
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
  return [x + along * cosine - across * sine, z + along * sine + across * cosine];
}

export function toCourt({ x, z, turn }: CourtPlace, [worldX, worldZ]: readonly [x: number, z: number]): Spot {
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
  return [(worldX - x) * cosine + (worldZ - z) * sine, (worldZ - z) * cosine - (worldX - x) * sine];
}

export const courtRing = (place: CourtPlace, { long, wide }: CourtSize): Ring =>
  ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const).map(([along, across]) => toWorld(place, [along * long, across * wide]));

export const arcPath = ([along, across]: Spot, radius: number, [from, to]: Band): readonly Spot[] =>
  Array.from({ length: ARC_STEPS + 1 }, (_, step): Spot => {
    const angle = from + ((to - from) * step) / ARC_STEPS;
    return [along + radius * Math.cos(angle), across + radius * Math.sin(angle)];
  });

export const boxPath = ([west, east]: Band, [north, south]: Band): readonly Spot[] => [[west, north], [east, north], [east, south], [west, south], [west, north]];

export function mirroredAlong(mark: CourtMark): CourtMark {
  const flip = ([along, across]: Spot): Spot => [-along, across];
  switch (mark.kind) {
    case "area": return { ...mark, along: [-mark.along[1], -mark.along[0]] };
    case "stroke": return { ...mark, path: mark.path.map(flip) };
    case "fill": return { ...mark, outline: mark.outline.map(flip) };
    case "word": return { ...mark, at: flip(mark.at), turn: mark.turn + Math.PI };
  }
}
