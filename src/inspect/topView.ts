import { OrthographicCamera } from "three";
import type { Object3D, Scene, WebGLRenderer } from "three";
import { measurePixels } from "./measuredPixels";

export type Patch = Readonly<{ west: number; east: number; north: number; south: number }>;
const HIGHEST = 200;
const DEPTH = 400;
const NOTHING = -999;

export function heightsFromAbove(renderer: WebGLRenderer, { scene, solids, patch, cellsPerMeter }: Readonly<{ scene: Scene; solids: ReadonlySet<Object3D>; patch: Patch; cellsPerMeter: number }>): number[] {
  const { west, east, north, south } = patch;
  const [columns, rows] = [Math.round((east - west) * cellsPerMeter), Math.round((south - north) * cellsPerMeter)];
  const camera = new OrthographicCamera(-(east - west) / 2, (east - west) / 2, (south - north) / 2, -(south - north) / 2, 0, DEPTH);
  camera.position.set((west + east) / 2, HIGHEST, (north + south) / 2);
  camera.rotation.set(-Math.PI / 2, 0, 0);
  camera.updateMatrixWorld();
  const pixelAt = measurePixels(renderer, { scene, solids, camera, columns, rows });
  return Array.from({ length: rows * columns }, (_, index) => {
    const pixel = pixelAt(index % columns, Math.floor(index / columns));
    return pixel === undefined ? NOTHING : Math.round(pixel.height * 100) / 100;
  });
}
