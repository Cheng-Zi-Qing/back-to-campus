import { Vector3 } from "three";
import { requirePresent } from "../invariant";

export type Bead = Readonly<{ at: Vector3; radius: number }>;
export type Limb = readonly [from: Bead, to: Bead];
export type Part = Readonly<{ limbs: readonly Limb[]; melts: number }>;
export type Skin = Readonly<{ places: readonly Vector3[]; faces: readonly number[] }>;
type Box = Readonly<{ min: Vector3; max: Vector3 }>;
type Depth = (place: Vector3) => number;

const CORNERS = Array.from({ length: 8 }, (_, corner) => [corner & 1, (corner >> 1) & 1, (corner >> 2) & 1] as const);
const EDGES = CORNERS.flatMap((from, index) => [0, 1, 2].filter((axis) => from[axis] === 0).map((axis) => [index, index | (1 << axis)] as const));

function depthOfLimb([from, to]: Limb): Depth {
  const [way, spot] = [to.at.clone().sub(from.at), new Vector3()];
  const long = way.lengthSq();
  return (place) => {
    spot.copy(place).sub(from.at);
    const share = Math.min(1, Math.max(0, spot.dot(way) / long));
    return Math.sqrt((spot.x - way.x * share) ** 2 + (spot.y - way.y * share) ** 2 + (spot.z - way.z * share) ** 2) - (from.radius + (to.radius - from.radius) * share);
  };
}

const melted = (nearest: number, own: number, melts: number): number => {
  const close = melts === 0 ? 0 : Math.max(0, melts - Math.abs(nearest - own)) / melts;
  return Math.min(nearest, own) - close * close * melts * 0.25;
};

export function grown(parts: readonly Part[], melts: number): Depth {
  const depths = parts.map(({ limbs, melts: within }) => ({ within, limbs: limbs.map(depthOfLimb) }));
  return (place) => depths.reduce((nearest, { within, limbs }) => melted(nearest, limbs.reduce((own, depth) => melted(own, depth(place), within), 1), melts), 1);
}

export function skinOver(depth: Depth, { min, max }: Box, cell: number): Skin {
  const size = [max.x - min.x, max.y - min.y, max.z - min.z].map((long) => Math.ceil(long / cell) + 1) as [number, number, number];
  const [wide, high] = size;
  const slot = (x: number, y: number, z: number): number => x + wide * (y + high * z);
  const placeOf = (x: number, y: number, z: number): Vector3 => new Vector3(min.x + x * cell, min.y + y * cell, min.z + z * cell);
  const field = new Float32Array(size[0] * size[1] * size[2]);
  const spot = new Vector3();
  for (let z = 0; z < size[2]; z++) for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) field[slot(x, y, z)] = depth(spot.set(min.x + x * cell, min.y + y * cell, min.z + z * cell));
  const at = (index: number): number => field[index] ?? 1;
  const places: Vector3[] = [];
  const pointIn = new Map<number, number>();
  const pointOf = (x: number, y: number, z: number): number => {
    const known = pointIn.get(slot(x, y, z));
    if (known !== undefined) return known;
    const values = CORNERS.map(([dx, dy, dz]) => at(slot(x + dx, y + dy, z + dz)));
    const middle = new Vector3();
    let crossed = 0;
    for (const [one, other] of EDGES) {
      const [from, to] = [values[one] ?? 0, values[other] ?? 0];
      if (from < 0 === to < 0) continue;
      const [start, end] = [requirePresent(CORNERS[one], "corner"), requirePresent(CORNERS[other], "corner")];
      const share = from / (from - to);
      middle.add(new Vector3(start[0] + (end[0] - start[0]) * share, start[1] + (end[1] - start[1]) * share, start[2] + (end[2] - start[2]) * share));
      crossed++;
    }
    places.push(middle.divideScalar(Math.max(1, crossed)).multiplyScalar(cell).add(placeOf(x, y, z)));
    pointIn.set(slot(x, y, z), places.length - 1);
    return places.length - 1;
  };
  const faces: number[] = [];
  const steps = [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const;
  for (let z = 1; z < size[2] - 1; z++) for (let y = 1; y < size[1] - 1; y++) for (let x = 1; x < size[0] - 1; x++) {
    const here = at(slot(x, y, z));
    steps.forEach(([dx, dy, dz], axis) => {
      const there = at(slot(x + dx, y + dy, z + dz));
      if (here < 0 === there < 0) return;
      const [u, v] = [requirePresent(steps[(axis + 1) % 3], "axis"), requirePresent(steps[(axis + 2) % 3], "axis")];
      const corner = (alongU: number, alongV: number): number => pointOf(x - u[0] * alongU - v[0] * alongV, y - u[1] * alongU - v[1] * alongV, z - u[2] * alongU - v[2] * alongV);
      const [a, b, c, d] = [corner(1, 1), corner(0, 1), corner(0, 0), corner(1, 0)];
      faces.push(...(here < 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
    });
  }
  return { places, faces };
}
