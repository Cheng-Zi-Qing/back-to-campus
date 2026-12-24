import { InstancedMesh, LOD, Matrix4, Vector3 } from "three";
import type { BufferGeometry, Object3D } from "three";
import { CROWN_NAME } from "../world/trees";
import type { HeightGrid } from "../world/heightGrid";

export type Crown = Readonly<{ x: number; z: number; bottom: number; top: number }>;
const EDGES = [0.05, 0.98] as const;

function edgesOf(geometry: BufferGeometry): readonly [number, number] {
  const position = geometry.getAttribute("position");
  const heights = Array.from({ length: position.count }, (_, vertex) => position.getY(vertex)).sort((a, b) => a - b);
  const at = (share: number): number => heights[Math.floor(share * (heights.length - 1))] ?? 0;
  return [at(EDGES[0]), at(EDGES[1])];
}

export function crownsOf(mesh: InstancedMesh, terrain: HeightGrid): Crown[] {
  const [low, high] = edgesOf(mesh.geometry);
  return Array.from({ length: mesh.count }, (_, index) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(index, matrix);
    matrix.premultiply(mesh.matrixWorld);
    const { x, z } = new Vector3().setFromMatrixPosition(matrix);
    const ground = terrain.heightAt(x, z);
    return { x, z, bottom: new Vector3(0, low, 0).applyMatrix4(matrix).y - ground, top: new Vector3(0, high, 0).applyMatrix4(matrix).y - ground };
  });
}

export function crownsDrawn(scene: Object3D, terrain: HeightGrid): Crown[] {
  const nearest: Object3D[] = [];
  scene.traverse((item) => {
    if (item instanceof LOD && item.levels[0] !== undefined) nearest.push(item.levels[0].object);
  });
  return nearest.flatMap(({ children }) => children).filter((mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh && mesh.name === CROWN_NAME).flatMap((mesh) => crownsOf(mesh, terrain));
}
