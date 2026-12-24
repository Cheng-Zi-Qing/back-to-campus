import type { Building } from "../mapPackage";
import { isInsideRing } from "../rings";
import { planBuilding } from "./massing";
import type { GroundHeight, WallSide } from "./massing";
import { wallFrame } from "./meshWriter";

export type FrontDoor = Readonly<{ building: number; x: number; z: number; facing: readonly [number, number]; scale: number }>;

export function frontDoorOf(building: Building, groundAt: GroundHeight): FrontDoor | undefined {
  const sides = planBuilding(building, groundAt).masses.flatMap((mass) => mass.sides);
  const ways = [...sides.filter(({ entrance }) => entrance !== null), ...sides.filter(({ isFront }) => isFront), ...sides].map((side) => doorwayOf(side, building.id));
  return ways.find(({ x, z, facing: [outX, outZ] }) => !isInsideRing(building.ring, x + outX, z + outZ));
}

function doorwayOf({ from, to, entrance }: WallSide, building: number): FrontDoor {
  const { at, length } = wallFrame(from, to);
  const along = entrance?.along ?? length / 2;
  const [x, , z] = at(along, 0, 0);
  const [outX, , outZ] = at(along, 0, 1);
  return { building, x, z, facing: [outX - x, outZ - z], scale: 1 };
}
