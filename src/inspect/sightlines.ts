import { MathUtils, PerspectiveCamera } from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";
import { measurePixels } from "./measuredPixels";

export type Sight = Readonly<{ eye: readonly [number, number, number]; compass: number; pitch: number; fov: number; size: readonly [number, number] }>;
export type SightLine = Readonly<{ row: number } | { column: number }>;
export type SeenEdge = Readonly<{ at: number; distance: number }>;
const SMALLEST_STEP = 0.04;
const SKY = 1e-6;
const NEAR = 0.3;
const FAR = 2000;

export function edgesAlong(distances: readonly (number | undefined)[]): SeenEdge[] {
  const nearness = distances.map((distance) => (distance === undefined ? SKY : 1 / distance));
  const jumpAt = (index: number): number => {
    const [before2, before, after, after2] = [index - 2, index - 1, index, index + 1].map((spot) => nearness[spot]);
    if (before === undefined || after === undefined) return 0;
    const jumps = [before2 === undefined ? after - before : after - (2 * before - before2), after2 === undefined ? after - before : before - (2 * after - after2)];
    return Math.min(...jumps.map(Math.abs)) / Math.max(before, after) ** 2;
  };
  return nearness.flatMap((_, at) => (jumpAt(at) > SMALLEST_STEP ? [{ at, distance: 1 / Math.max(nearness[at] ?? SKY, nearness[at - 1] ?? SKY) }] : []));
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
