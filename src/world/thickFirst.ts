import { BufferGeometry, Mesh, Sphere, Vector3 } from "three";
import type { Object3D } from "three";
import type { Planner } from "./planner";

type Order = Readonly<{ thicknesses: readonly number[]; ends: readonly number[] }>;
const ORDER = "thickFirst";
const LEAST_PIXELS = 0.3;
const PIXELS_PER_RADIAN = 1100;

export function thicknessOf(geometry: BufferGeometry): number {
  geometry.computeBoundingBox();
  const [, middle = 0] = (geometry.boundingBox?.getSize(new Vector3()).toArray() ?? []).toSorted((one, other) => one - other);
  return middle;
}

export function thickestFirst(geometries: readonly BufferGeometry[]): Readonly<{ sorted: readonly BufferGeometry[]; order: Order }> {
  const ranked = geometries.map((geometry) => ({ geometry, thickness: thicknessOf(geometry) })).toSorted((one, other) => other.thickness - one.thickness);
  let end = 0;
  const ends = ranked.map(({ geometry }) => (end += geometry.getAttribute("position").count));
  return { sorted: ranked.map(({ geometry }) => geometry), order: { thicknesses: ranked.map(({ thickness }) => thickness), ends } };
}

export function rememberOrder(geometry: BufferGeometry, order: Order): BufferGeometry {
  geometry.userData[ORDER] = order;
  return geometry;
}

export function drawAsSeenFrom(geometry: BufferGeometry, meters: number): void {
  const order = geometry.userData[ORDER] as Order | undefined;
  const isWhole = order === undefined || order.ends.at(-1) !== geometry.getAttribute("position").count;
  geometry.setDrawRange(0, isWhole ? Number.POSITIVE_INFINITY : endOf(order, (meters * LEAST_PIXELS) / PIXELS_PER_RADIAN));
}

function endOf({ thicknesses, ends }: Order, thinnest: number): number {
  let [low, high] = [0, thicknesses.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((thicknesses[middle] ?? 0) >= thinnest) low = middle + 1;
    else high = middle;
  }
  return ends[low - 1] ?? 0;
}

export function planThinParts(built: Object3D, planner: Pick<Planner, "plan">): void {
  built.updateWorldMatrix(true, true);
  built.traverse((part) => {
    if (!(part instanceof Mesh) || !(part.geometry instanceof BufferGeometry) || part.geometry.userData[ORDER] === undefined) return;
    const { geometry } = part;
    if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
    const { center, radius } = (geometry.boundingSphere ?? new Sphere()).clone().applyMatrix4(part.matrixWorld);
    planner.plan({ middle: center, reach: radius, show: (meters) => drawAsSeenFrom(geometry, meters) });
  });
}
