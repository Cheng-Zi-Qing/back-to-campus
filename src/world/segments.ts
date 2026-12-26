import type { Ring } from "./rings";

type Vertex = readonly [number, number];
type Nearest = Readonly<{ share: number; x: number; z: number; distance: number }>;

export function nearestOnSegment([fromX, fromZ]: Vertex, [toX, toZ]: Vertex, [x, z]: Vertex): Nearest {
  const [alongX, alongZ] = [toX - fromX, toZ - fromZ];
  const share = Math.min(1, Math.max(0, ((x - fromX) * alongX + (z - fromZ) * alongZ) / (alongX ** 2 + alongZ ** 2 || 1)));
  const [nearX, nearZ] = [fromX + alongX * share, fromZ + alongZ * share];
  return { share, x: nearX, z: nearZ, distance: Math.hypot(x - nearX, z - nearZ) };
}

export function distanceFrom([fromX, fromZ]: Vertex, [toX, toZ]: Vertex): (x: number, z: number) => number {
  const [alongX, alongZ] = [toX - fromX, toZ - fromZ];
  const square = alongX ** 2 + alongZ ** 2 || 1;
  return (x, z) => {
    const share = Math.min(1, Math.max(0, ((x - fromX) * alongX + (z - fromZ) * alongZ) / square));
    return Math.hypot(x - (fromX + alongX * share), z - (fromZ + alongZ * share));
  };
}

export const distanceToSegment = (from: Vertex, to: Vertex, spot: Vertex): number => nearestOnSegment(from, to, spot).distance;

export const distanceToPath = (points: Ring, spot: Vertex): number => Math.min(...points.map((to, index) => distanceToSegment(points[index - 1] ?? to, to, spot)));

export const distanceToRing = (ring: Ring, spot: Vertex): number => Math.min(...ring.map((to, index) => distanceToSegment(ring.at(index - 1) ?? to, to, spot)));
