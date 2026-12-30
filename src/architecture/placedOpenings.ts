import type { WallPiece } from "./blockWalls";
import type { PlanPoint } from "./parts";

export type WallOpening = Readonly<{ from: PlanPoint; to: PlanPoint; row: readonly [bottom: number, top: number] }>;
export type PlacedOpening<Kind extends WallOpening> = Readonly<{ opening: Kind; left: number; right: number }>;

const ON_FACE = 0.03;
const SLACK = 1e-6;

function measuredAlong({ from, to }: WallPiece, spot: PlanPoint): Readonly<{ at: number; off: number }> {
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const [unitX, unitZ] = [(from.x - to.x) / long, (from.z - to.z) / long];
  return { at: (spot.x - to.x) * unitX + (spot.z - to.z) * unitZ, off: Math.abs((spot.x - to.x) * unitZ - (spot.z - to.z) * unitX) };
}

export function placedOn<Kind extends WallOpening>(piece: WallPiece, opening: Kind): readonly PlacedOpening<Kind>[] {
  const [one, other] = [measuredAlong(piece, opening.from), measuredAlong(piece, opening.to)];
  const [left, right] = [Math.min(one.at, other.at), Math.max(one.at, other.at)];
  const long = Math.hypot(piece.to.x - piece.from.x, piece.to.z - piece.from.z);
  const isOnFace = one.off < ON_FACE && other.off < ON_FACE && left >= -SLACK && right <= long + SLACK;
  return isOnFace && opening.row[0] >= piece.bottom - SLACK && opening.row[1] <= piece.top + SLACK ? [{ opening, left, right }] : [];
}

export const placeOpenings = <Kind extends WallOpening>(pieces: readonly WallPiece[], openings: readonly Kind[]): ReadonlyMap<WallPiece, readonly PlacedOpening<Kind>[]> =>
  new Map(pieces.map((piece) => [piece, openings.flatMap((opening) => placedOn(piece, opening))]));
