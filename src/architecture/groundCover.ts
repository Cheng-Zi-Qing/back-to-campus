import { Mesh, MeshStandardMaterial } from "three";
import type { Material, Object3D } from "three";

const STAND_IN_NAME = "campus ground";
export const GROUND_STAND_IN = Object.assign(new MeshStandardMaterial(), { name: STAND_IN_NAME });

export function coverWithGround(part: Object3D, ground: Material): void {
  part.traverse((thing) => {
    if (thing instanceof Mesh && (thing.material as Material).name === STAND_IN_NAME) thing.material = ground;
  });
}
