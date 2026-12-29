import { CylinderGeometry, Matrix4, Quaternion, Vector3 } from "three";
import { InvariantError } from "../invariant";
import type { FacadeMaterial, Kit } from "./facade";

type Corner = readonly [x: number, y: number, z: number];
export type Bar = Readonly<{ from: Corner; to: Corner; radius: number; material: FacadeMaterial; sides?: number }>;
const UP = new Vector3(0, 1, 0);

export function addBar(kit: Kit, { from, to, radius, material, sides = 8 }: Bar, placement: Matrix4 = new Matrix4()): void {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const along = end.clone().sub(start);
  if (along.length() === 0) throw new InvariantError(`a bar at ${from.join()} has no length`);
  const lying = new Matrix4().compose(start.add(end).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(UP, along.clone().normalize()), new Vector3(1, 1, 1));
  kit.add(material, new CylinderGeometry(radius, radius, along.length(), sides), placement.clone().multiply(lying));
}
