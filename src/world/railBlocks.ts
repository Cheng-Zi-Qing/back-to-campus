import type { Ring } from "./rings";

export type RailPath = readonly (readonly [x: number, y: number, z: number])[];
export type RailBlock = Readonly<{ ring: Ring; level: number }>;
const HALF_THICK = 0.05;
const LONGEST_PIECE = 0.8;

export const railBlocks = (paths: readonly RailPath[]): readonly RailBlock[] => paths.flatMap((path) => path.slice(1).flatMap((end, index) => piecesOf(path[index] ?? end, end)));

function piecesOf([fromX, fromY, fromZ]: RailPath[number], [toX, toY, toZ]: RailPath[number]): RailBlock[] {
  const length = Math.hypot(toX - fromX, toZ - fromZ);
  if (length === 0) return [];
  const count = Math.ceil(length / LONGEST_PIECE);
  const [sideX, sideZ] = [(-(toZ - fromZ) / length) * HALF_THICK, ((toX - fromX) / length) * HALF_THICK];
  const at = (share: number): readonly [number, number] => [fromX + (toX - fromX) * share, fromZ + (toZ - fromZ) * share];
  return Array.from({ length: count }, (_, piece) => {
    const [[startX, startZ], [endX, endZ]] = [at(piece / count), at((piece + 1) / count)];
    return {
      ring: [[startX + sideX, startZ + sideZ], [endX + sideX, endZ + sideZ], [endX - sideX, endZ - sideZ], [startX - sideX, startZ - sideZ]],
      level: fromY + ((toY - fromY) * (piece + 0.5)) / count,
    };
  });
}
