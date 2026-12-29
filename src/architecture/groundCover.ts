import { Mesh, MeshStandardMaterial } from "three";
import type { Material, Object3D } from "three";

export const GROUND_NAME = "campus ground";
export const GROUND_STAND_IN = Object.assign(new MeshStandardMaterial(), { name: GROUND_NAME });

export function coverWithGround(part: Object3D, ground: Material): void {
  for (const thing of groundPartsOf(part)) thing.material = ground;
}

export function groundPartsOf(part: Object3D): Mesh[] {
  const found: Mesh[] = [];
  part.traverse((thing) => {
    if (thing instanceof Mesh && (thing.material as Material).name === GROUND_NAME) found.push(thing);
  });
  return found;
}
