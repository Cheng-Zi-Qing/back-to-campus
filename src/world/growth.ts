import type { Object3D } from "three";

type Viewer = Readonly<{ x: number; z: number }>;
export type Piece = Viewer & Readonly<{ reach: number; build: () => readonly Object3D[] }>;
type Pace = Readonly<{ meters: number; milliseconds: number; breathe: () => Promise<void> }>;
export type Growth = Readonly<{
  growWithin: (viewer: Viewer, meters: number) => void;
  growNearby: (viewer: Viewer, pace: Pace) => Promise<void>;
  growFor: (viewer: Viewer, milliseconds: number) => void;
  awaitMore: () => (arrived: readonly Piece[]) => void;
  isDone: () => boolean;
}>;
type Site = Readonly<{ place: (built: readonly Object3D[]) => void; now: () => number }>;

const gapTo = ({ x, z, reach }: Piece, viewer: Viewer): number => Math.hypot(x - viewer.x, z - viewer.z) - reach;

export function createGrowth(pieces: readonly Piece[], { place, now }: Site): Growth {
  const waiting = new Set(pieces);
  let deliveries = 0;
  const nearestFirst = (viewer: Viewer): Piece[] => [...waiting].sort((a, b) => gapTo(a, viewer) - gapTo(b, viewer));
  const build = (piece: Piece): void => {
    waiting.delete(piece);
    place(piece.build());
  };
  return {
    growWithin: (viewer, meters) => nearestFirst(viewer).filter((piece) => gapTo(piece, viewer) < meters).forEach(build),
    growNearby: async (viewer, { meters, milliseconds, breathe }) => {
      let end = now() + milliseconds;
      for (const piece of nearestFirst(viewer).filter((near) => gapTo(near, viewer) < meters)) {
        build(piece);
        if (now() < end) continue;
        await breathe();
        end = now() + milliseconds;
      }
    },
    growFor: (viewer, milliseconds) => {
      const end = now() + milliseconds;
      for (const piece of nearestFirst(viewer)) {
        if (now() >= end) return;
        build(piece);
      }
    },
    awaitMore: () => {
      deliveries += 1;
      return (arrived) => {
        deliveries -= 1;
        for (const piece of arrived) waiting.add(piece);
      };
    },
    isDone: () => waiting.size === 0 && deliveries === 0,
  };
}
