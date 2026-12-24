import { Matrix4 } from "three";
import type { BufferGeometry } from "three";
import type { Ring } from "../world/rings";
import type { PlanPoint } from "./parts";

export type TurnedSite = Readonly<{
  matrix: Matrix4;
  spotAt: (local: PlanPoint) => PlanPoint;
  ringAt: (local: Ring) => Ring;
  place: <Name>(parts: ReadonlyMap<Name, BufferGeometry>) => ReadonlyMap<Name, BufferGeometry>;
}>;

export function createTurnedSite({ center, turn }: Readonly<{ center: PlanPoint; turn: number }>): TurnedSite {
  const [along, aside] = [Math.cos(turn), Math.sin(turn)];
  const matrix = new Matrix4().makeRotationY(turn).setPosition(center.x, 0, center.z);
  const spotAt = ({ x, z }: PlanPoint): PlanPoint => ({ x: center.x + along * x + aside * z, z: center.z - aside * x + along * z });
  return {
    matrix,
    spotAt,
    ringAt: (local) => local.map(([x, z]) => {
      const spot = spotAt({ x, z });
      return [spot.x, spot.z] as const;
    }),
    place: (parts) => new Map([...parts].map(([name, geometry]) => [name, geometry.clone().applyMatrix4(matrix)])),
  };
}
