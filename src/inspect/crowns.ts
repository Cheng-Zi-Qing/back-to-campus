import { InstancedMesh, LOD, Matrix4, Vector3 } from "three";
import type { Object3D } from "three";
import { crownEdges } from "../assets/trees/treeGeometry";
import { CROWN_NAME } from "../world/trees";
import type { HeightGrid } from "../world/heightGrid";

export type Crown = Readonly<{ x: number; z: number; bottom: number; top: number }>;

export function crownsOf(mesh: InstancedMesh, terrain: HeightGrid): Crown[] {
  const { foot, top } = crownEdges(mesh.geometry);
  return Array.from({ length: mesh.count }, (_, index) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(index, matrix);
    matrix.premultiply(mesh.matrixWorld);
    const { x, z } = new Vector3().setFromMatrixPosition(matrix);
    const ground = terrain.heightAt(x, z);
    return { x, z, bottom: new Vector3(0, foot, 0).applyMatrix4(matrix).y - ground, top: new Vector3(0, top, 0).applyMatrix4(matrix).y - ground };
  });
}

export function crownsDrawn(scene: Object3D, terrain: HeightGrid): Crown[] {
  const nearest: Object3D[] = [];
  scene.traverse((item) => {
    if (item instanceof LOD && item.levels[0] !== undefined) nearest.push(item.levels[0].object);
  });
  return nearest.flatMap(({ children }) => children).filter((mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh && mesh.name === CROWN_NAME).flatMap((mesh) => crownsOf(mesh, terrain));
}
