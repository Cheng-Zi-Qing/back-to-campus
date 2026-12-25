import { BoxGeometry, Matrix4, Vector3 } from "three";
import type { FacadeMaterial, Kit } from "./facade";

export type RailPoint = readonly [x: number, y: number, z: number];
export type RailLook = Readonly<{ high: number; material: FacadeMaterial }>;
const THICK = 0.045;
const POST_STEP = 1.6;
const RAIL_SHARES = [0.34, 0.67, 1] as const;
const POST_SUNK = 0.3;

export function addPathRail(kit: Kit, path: readonly RailPoint[], { high, material }: RailLook = { high: 1.05, material: "bronze" }): void {
  path.slice(1).forEach((end, index) => {
    const [from, to] = [new Vector3(...(path[index] ?? end)), new Vector3(...end)];
    for (const share of RAIL_SHARES) addSlimBar(kit, material, [lifted(from, high * share), lifted(to, high * share)]);
    const posts = Math.max(1, Math.round(from.distanceTo(to) / POST_STEP));
    for (let post = 0; post <= posts; post++) {
      const foot = from.clone().lerp(to, post / posts);
      addSlimBar(kit, material, [lifted(foot, -POST_SUNK), lifted(foot, high)]);
    }
  });
}

const lifted = (spot: Vector3, high: number): Vector3 => spot.clone().setY(spot.y + high);

function addSlimBar(kit: Kit, material: FacadeMaterial, [start, end]: readonly [Vector3, Vector3]): void {
  const along = end.clone().sub(start);
  const [yaw, pitch] = [Math.atan2(along.x, along.z), Math.atan2(along.y, Math.hypot(along.x, along.z))];
  const middle = start.clone().lerp(end, 0.5);
  const place = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationX(-pitch)).setPosition(middle);
  kit.add(material, new BoxGeometry(THICK, THICK, along.length()), place);
}
