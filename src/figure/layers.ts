import { MathUtils } from "three";
import type { Vector3 } from "three";
import { BINDS } from "./skeleton";
import type { Bone } from "./skeleton";

const { smoothstep } = MathUtils;
const LAYER = 0.03;
const ARM_IN_SLEEVE = 0.05;
const COLLAR = { under: 1.43, bare: 1.5 } as const;
const WAIST = { shorts: 1, shirtOnly: 1.12 } as const;
const LEG = { bare: 0.48, under: 0.6 } as const;
const SLEEVE = { under: 0.24, bare: 0.33 } as const;

const alongTheArm = ({ x, y, z }: Vector3): number => {
  const [atX = 0, atY = 0, atZ = 0] = BINDS.rightArm ?? [];
  return Math.hypot(Math.abs(x) - Math.abs(atX), y - atY, z - atZ);
};

export const SHORTS_BEHIND = LAYER;

export function skinBehind(place: Vector3, bone: Bone): number {
  if (/Hand$/.test(bone)) return 0;
  if (/(Arm|Forearm)$/.test(bone)) return ARM_IN_SLEEVE * (1 - smoothstep(alongTheArm(place), SLEEVE.under, SLEEVE.bare));
  const underShirt = LAYER * (1 - smoothstep(place.y, COLLAR.under, COLLAR.bare));
  const underShorts = LAYER * (1 - smoothstep(place.y, WAIST.shorts, WAIST.shirtOnly));
  return (underShirt + underShorts) * smoothstep(place.y, LEG.bare, LEG.under);
}
