import type { PlanPoint } from "../../architecture/parts";
import { requirePresent } from "../../invariant";
import type { Ring } from "../rings";

export type Station = PlanPoint & Readonly<{ sideX: number; sideZ: number; along: number }>;

const SHARPEST_MITER = 0.5;

export function lengthOf(points: Ring): number {
  return points.slice(1).reduce((total, [x, z], index) => {
    const [fromX, fromZ] = requirePresent(points[index], "line point");
    return total + Math.hypot(x - fromX, z - fromZ);
  }, 0);
}

export function subdivide(points: Ring, step: number): Ring {
  const [first] = points;
  if (first === undefined) return [];
  const rest = points.slice(1).flatMap(([x, z], index) => {
    const [fromX, fromZ] = requirePresent(points[index], "line point");
    const count = Math.max(1, Math.ceil(Math.hypot(x - fromX, z - fromZ) / step));
    return Array.from({ length: count }, (_, part): readonly [number, number] => [fromX + ((x - fromX) * (part + 1)) / count, fromZ + ((z - fromZ) * (part + 1)) / count]);
  });
  return [first, ...rest];
}

export function stationsAlong(points: Ring): Station[] {
  const isClosed = points.length > 3 && samePlace(points[0], points.at(-1));
  let along = 0;
  return points.map(([x, z], index) => {
    const before = points[index - 1] ?? (isClosed ? points.at(-2) : undefined);
    const after = points[index + 1] ?? (isClosed ? points[1] : undefined);
    const incoming = before === undefined ? undefined : sideOf(before, [x, z]);
    const outgoing = after === undefined ? undefined : sideOf([x, z], after);
    const [aX, aZ] = incoming ?? outgoing ?? [0, 0];
    const [bX, bZ] = outgoing ?? incoming ?? [0, 0];
    const size = Math.hypot(aX + bX, aZ + bZ) || 1;
    const [sideX, sideZ] = [(aX + bX) / size, (aZ + bZ) / size];
    const stretch = 1 / Math.max(SHARPEST_MITER, sideX * aX + sideZ * aZ);
    const previous = points[index - 1];
    along += previous === undefined ? 0 : Math.hypot(x - previous[0], z - previous[1]);
    return { x, z, sideX: sideX * stretch, sideZ: sideZ * stretch, along };
  });
}

const samePlace = (a: Ring[number] | undefined, b: Ring[number] | undefined): boolean => a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1];

function sideOf([fromX, fromZ]: Ring[number], [toX, toZ]: Ring[number]): readonly [number, number] {
  const length = Math.hypot(toX - fromX, toZ - fromZ) || 1;
  return [(toZ - fromZ) / length, -(toX - fromX) / length];
}
