import { MathUtils, PerspectiveCamera } from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";
import { measurePixels } from "./measuredPixels";

export type Sight = Readonly<{ eye: readonly [number, number, number]; compass: number; pitch: number; fov: number; size: readonly [number, number] }>;
export type SightLine = Readonly<{ row: number } | { column: number }>;
export type SeenEdge = Readonly<{ at: number; distance: number }>;
const SMALLEST_STEP = 0.025;
const SKY = 1e-6;
const NEAR = 0.3;
const FAR = 2000;

export function edgesAlong(distances: readonly (number | undefined)[]): SeenEdge[] {
  const nearness = distances.map((distance) => (distance === undefined ? SKY : 1 / distance));
  const valueAt = (index: number): number => nearness[Math.min(Math.max(index, 0), nearness.length - 1)] ?? SKY;
  const nearest = (index: number): number => Math.max(valueAt(index - 1), valueAt(index), valueAt(index + 1));
  const isBent = (index: number): boolean => index > 0 && index < nearness.length - 1 && Math.abs(valueAt(index + 1) - 2 * valueAt(index) + valueAt(index - 1)) / nearest(index) ** 2 > SMALLEST_STEP;
  const jumpBefore = (index: number): number => Math.abs(valueAt(index) - valueAt(index - 1));
  const bends = nearness.map((_, index) => index).filter(isBent);
  return bends.filter((index) => !bends.includes(index - 1)).map((first) => {
    const end = nearness.findIndex((_, index) => index > first && !isBent(index));
    const at = Array.from({ length: end - first + 1 }, (_, step) => first + step).reduce((best, index) => (jumpBefore(index) > jumpBefore(best) ? index : best), first);
    return { at, distance: 1 / Math.max(valueAt(at - 1), valueAt(at)) };
  });
}

type Campus = Readonly<{ scene: Scene; solids: ReadonlySet<Object3D> }>;

export function edgesSeen(renderer: WebGLRenderer, { scene, solids }: Campus, { sight, lines }: Readonly<{ sight: Sight; lines: readonly SightLine[] }>): SeenEdge[][] {
  const [columns, rows] = sight.size;
  const camera = new PerspectiveCamera(sight.fov, columns / rows, NEAR, FAR);
  camera.position.set(...sight.eye);
  camera.rotation.set(MathUtils.degToRad(sight.pitch), -MathUtils.degToRad(sight.compass), 0, "YXZ");
  camera.updateMatrixWorld();
  const pixelAt = measurePixels(renderer, { scene, solids, camera, columns, rows });
  return lines.map((line) => edgesAlong("row" in line
    ? Array.from({ length: columns }, (_, column) => pixelAt(column, line.row)?.distance)
    : Array.from({ length: rows }, (_, row) => pixelAt(line.column, row)?.distance)));
}
