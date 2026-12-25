import { CylinderGeometry, Matrix4, Quaternion, Vector3 } from "three";
import { requirePresent } from "../invariant";
import type { FacadeMaterial, Kit } from "./facade";

export type RailPoint = Readonly<{ x: number; y: number; z: number }>;
export type PipeRail = Readonly<{ path: readonly RailPoint[]; heights: readonly number[]; material: FacadeMaterial; postsApart?: number }>;
const PIPE = { radius: 0.028, sides: 6 } as const;
const POST_APART = 1.6;
const SUNK = 0.1;
const UP = new Vector3(0, 1, 0);

export function addPipeRail(kit: Kit, { path, heights, material, postsApart = POST_APART }: PipeRail): void {
  const top = Math.max(...heights);
  const at = ({ x, y, z }: RailPoint, above: number): Vector3 => new Vector3(x, y + above, z);
  const addPipe = (from: Vector3, to: Vector3): void => {
    const along = to.clone().sub(from);
    const turn = new Quaternion().setFromUnitVectors(UP, along.clone().normalize());
    const middle = from.clone().add(to).multiplyScalar(0.5);
    kit.add(material, new CylinderGeometry(PIPE.radius, PIPE.radius, along.length(), PIPE.sides), new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)));
  };
  path.slice(1).forEach((to, index) => {
    const from = requirePresent(path[index], "rail point");
    for (const height of heights) addPipe(at(from, height), at(to, height));
    const bays = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / postsApart));
    for (let post = index === 0 ? 0 : 1; post <= bays; post++) {
      const share = post / bays;
      const foot = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share };
      addPipe(at(foot, -SUNK), at(foot, top));
    }
  });
}
