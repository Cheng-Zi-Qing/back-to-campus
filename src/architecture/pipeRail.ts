import { CylinderGeometry, Matrix4, Quaternion, Vector3 } from "three";
import type { RunPoint } from "./balustrade";
import type { FacadeMaterial, Kit } from "./facade";

export type PipeRail = Readonly<{ path: readonly RunPoint[]; levels: readonly number[]; spacing: number; material: FacadeMaterial }>;
const RADIUS = 0.024;
const SUNK = 0.1;
const UP = new Vector3(0, 1, 0);

export function addPipeRail(kit: Kit, { path, levels, spacing, material }: PipeRail): void {
  const spots = path.map(({ x, y, z }) => new Vector3(x, y, z));
  const top = Math.max(...levels);
  const pipe = (from: Vector3, to: Vector3): void => {
    const run = to.clone().sub(from);
    const placement = new Matrix4().compose(from.clone().lerp(to, 0.5), new Quaternion().setFromUnitVectors(UP, run.clone().normalize()), new Vector3(1, 1, 1));
    kit.add(material, new CylinderGeometry(RADIUS, RADIUS, run.length(), 8), placement);
  };
  const lifted = (spot: Vector3, by: number): Vector3 => spot.clone().setY(spot.y + by);
  spots.slice(1).forEach((to, index) => {
    const from = spots[index] ?? to;
    for (const level of levels) pipe(lifted(from, level), lifted(to, level));
    const posts = Math.max(1, Math.round(from.distanceTo(to) / spacing));
    for (let post = index === 0 ? 0 : 1; post <= posts; post++) {
      const foot = from.clone().lerp(to, post / posts);
      pipe(lifted(foot, -SUNK), lifted(foot, top));
    }
  });
}
