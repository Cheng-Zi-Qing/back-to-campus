import { InstancedMesh, Matrix4, Mesh } from "three";
import type { BufferGeometry, Object3D } from "three";
import { FOOT } from "../motion/limits";
import type { Shape } from "./solids";

type Around = Readonly<{ groundAt: (x: number, z: number) => number; isOnWalk: (x: number, z: number) => boolean; isListed: (place: Readonly<{ x: number; y: number; z: number }>) => boolean }>;
export type Drawn = Readonly<{ name: string; geometry: BufferGeometry; matrix?: Matrix4 }>;

const REACHED = { above: 0.05, below: 3.2 } as const;
const SMALLEST_EDGE = 0.2;
const ROUNDING = 0.01;
const PATCH_METERS = 32;
const CORNERS = [0, 1, 2] as const;
const PROBES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]] as const;
const PLANTS = /leaf|petal|shrub|grass|flower/i;
const UNMOVED = new Matrix4();

export function drawnParts(thing: Object3D): readonly Drawn[] {
  const parts: Drawn[] = [];
  thing.updateMatrixWorld();
  thing.traverse((part) => {
    if (part instanceof Mesh && !(part instanceof InstancedMesh)) parts.push({ name: part.name, geometry: part.geometry as BufferGeometry, matrix: part.matrixWorld });
  });
  return parts;
}

export function drawnSolids({ name, geometry, matrix = UNMOVED }: Drawn, { groundAt, isOnWalk, isListed }: Around): readonly Shape[] {
  if (PLANTS.test(name)) return [];
  const [places, index] = [geometry.clone().applyMatrix4(matrix).getAttribute("position"), geometry.getIndex()];
  const patches = new Map<string, number[]>();
  const [x, y, z] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]] as [Triple, Triple, Triple];
  for (let first = 0; first < (index?.count ?? places.count); first += 3) {
    for (const corner of CORNERS) {
      const at = index?.getX(first + corner) ?? first + corner;
      [x[corner], y[corner], z[corner]] = [places.getX(at), places.getY(at), places.getZ(at)];
    }
    if (isOrnament(x, y, z)) continue;
    const [highest, ground] = [Math.max(...y), groundAt(x[0], z[0])];
    if (highest < ground + REACHED.above || highest > ground + REACHED.below) continue;
    const isSteep = highest - Math.min(...y) > FOOT.stepUp + ROUNDING;
    if (isSteep && CORNERS.some((corner) => isOnWalk(x[corner], z[corner]))) continue;
    if (PROBES.some(([a, b, c]) => isListed({ x: x[0] * a + x[1] * b + x[2] * c, y: y[0] * a + y[1] * b + y[2] * c, z: z[0] * a + z[1] * b + z[2] * c }))) continue;
    const patch = `${Math.floor(x[0] / PATCH_METERS)},${Math.floor(z[0] / PATCH_METERS)}`;
    const corners = patches.get(patch) ?? [];
    for (const corner of CORNERS) corners.push(x[corner], y[corner], z[corner]);
    patches.set(patch, corners);
  }
  return [...patches.values()].map((corners) => ({ kind: "shape", corners: Float32Array.from(corners) }));
}

type Triple = [number, number, number];
function isOrnament(x: Triple, y: Triple, z: Triple): boolean {
  const edge = (from: 0 | 1 | 2, to: 0 | 1 | 2): number => (x[from] - x[to]) ** 2 + (y[from] - y[to]) ** 2 + (z[from] - z[to]) ** 2;
  return Math.max(edge(0, 1), edge(1, 2), edge(2, 0)) < SMALLEST_EDGE ** 2;
}
