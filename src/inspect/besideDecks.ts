import { BufferGeometry, Float32BufferAttribute, InstancedMesh, Mesh, SkinnedMesh, Vector3 } from "three";
import type { Object3D } from "three";
import { requirePresent } from "../invariant";
import type { Deck } from "../world/bridges";

const CELL_METERS = 4;
const ROW = 100_000;
const LARGE = 400;
const cellOf = (along: number): number => Math.floor(along / CELL_METERS);

export function trianglesBeside(decks: readonly Deck[], part: Object3D, cells: ReadonlySet<number> = cellsUnder(decks)): Object3D | undefined {
  if (!(part instanceof Mesh)) return part;
  const geometry = part.geometry as BufferGeometry;
  const isPlain = !(part instanceof InstancedMesh) && !(part instanceof SkinnedMesh) && !Array.isArray(part.material) && part.raycast === Mesh.prototype.raycast && Object.keys(geometry.morphAttributes).length === 0;
  if (!isPlain) return part;
  const kept = cornersNear(part, cells);
  if (kept.length === 0) return undefined;
  const near = new Mesh(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(kept, 3)), part.material);
  near.matrixAutoUpdate = false;
  near.matrixWorld.copy(part.matrixWorld);
  return near;
}

export function cellsUnder(decks: readonly Deck[]): ReadonlySet<number> {
  return new Set(decks.flatMap(({ points, width }) => points.slice(1).flatMap((to, index) => {
    const from = requirePresent(points[index], "deck point");
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / CELL_METERS));
    return Array.from({ length: steps + 1 }, (_, step) => step / steps).flatMap((share) => {
      const [x, z, reach] = [from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share, width / 2 + CELL_METERS];
      return cellsIn({ west: x - reach, east: x + reach, north: z - reach, south: z + reach });
    });
  })));
}

type Box = Readonly<{ west: number; east: number; north: number; south: number }>;
function cellsIn({ west, east, north, south }: Box): number[] {
  const [first, last] = [cellOf(west), cellOf(east)];
  return Array.from({ length: cellOf(south) - cellOf(north) + 1 }, (_, row) => (cellOf(north) + row) * ROW).flatMap((row) => Array.from({ length: last - first + 1 }, (_, column) => row + first + column));
}

function touches(cells: ReadonlySet<number>, { west, east, north, south }: Box): boolean {
  const [first, last, top, bottom] = [cellOf(west), cellOf(east), cellOf(north), cellOf(south)];
  if ((last - first + 1) * (bottom - top + 1) > LARGE) return true;
  for (let row = top; row <= bottom; row++) for (let column = first; column <= last; column++) if (cells.has(row * ROW + column)) return true;
  return false;
}

function cornersNear({ geometry, matrixWorld }: Mesh, cells: ReadonlySet<number>): number[] {
  const { index, drawRange } = geometry;
  const position = requirePresent(geometry.getAttribute("position"), "corners of a mesh");
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count);
  const kept: number[] = [];
  for (let corner = drawRange.start; corner + 2 < end; corner += 3) {
    [a, b, c].forEach((point, offset) => point.fromBufferAttribute(position, index === null ? corner + offset : index.getX(corner + offset)));
    const own = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z];
    for (const point of [a, b, c]) point.applyMatrix4(matrixWorld);
    if (touches(cells, { west: Math.min(a.x, b.x, c.x), east: Math.max(a.x, b.x, c.x), north: Math.min(a.z, b.z, c.z), south: Math.max(a.z, b.z, c.z) })) kept.push(...own);
  }
  return kept;
}
