import { Vector3 } from "three";
import type { Limb } from "../atmosphere/figureShade";
import type { FigureBody } from "./body";
import { ASIDE, JOINTS, SIDES, signOf } from "./skeleton";
import type { Bone, Side } from "./skeleton";

type Spot = readonly [x: number, y: number, z: number];
type Rounded = Readonly<{ bone: Bone; from: Spot; to: Spot; radius: number }>;

const sideOfBody = (side: Side): readonly Rounded[] => {
  const [arm, leg] = [signOf(side) * ASIDE.shoulder, signOf(side) * ASIDE.hip];
  return [
    { bone: "chest", from: [signOf(side) * 0.085, 1.345, 0.002], to: [signOf(side) * 0.08, 1.14, -0.004], radius: 0.13 },
    { bone: "hips", from: [signOf(side) * 0.075, 1.12, 0], to: [signOf(side) * 0.075, 0.99, 0.004], radius: 0.138 },
    { bone: `${side}Arm`, from: [arm, 1.405, 0], to: [arm, 1.22, 0], radius: 0.077 },
    { bone: `${side}Forearm`, from: [arm, 1.15, 0], to: [arm, 0.88, 0], radius: 0.045 },
    { bone: `${side}Hand`, from: [arm, 0.8, -0.004], to: [arm, 0.705, -0.01], radius: 0.041 },
    { bone: `${side}Thigh`, from: [leg, 0.88, 0], to: [leg * 1.12, 0.63, -0.004], radius: 0.117 },
    { bone: `${side}Shin`, from: [leg, 0.5, 0], to: [leg, 0.13, 0.008], radius: 0.061 },
    { bone: `${side}Foot`, from: [leg, 0.05, 0.05], to: [leg, 0.045, -0.15], radius: 0.052 },
  ];
};

const DRESSED: readonly Rounded[] = [
  ...SIDES.flatMap(sideOfBody),
  { bone: "spine", from: [0, 1.32, 0], to: [0, 1.045, 0], radius: 0.15 },
  { bone: "hips", from: [0, 0.965, -0.055], to: [0, 0.965, 0.062], radius: 0.105 },
  { bone: "chest", from: [-0.13, 1.42, 0.01], to: [0.13, 1.42, 0.01], radius: 0.07 },
  { bone: "neck", from: [0, 1.47, 0.014], to: [0, 1.58, 0.004], radius: 0.064 },
  { bone: "head", from: [0, 1.688, 0.008], to: [0, 1.65, 0.008], radius: 0.09 },
  { bone: "head", from: [0, 1.605, -0.045], to: [0, 1.67, -0.045], radius: 0.056 },
  { bone: "head", from: [-0.04, 1.695, -0.13], to: [0.04, 1.695, -0.13], radius: 0.03 },
];

export function limbsOf({ bones }: Pick<FigureBody, "bones">): readonly Limb[] {
  return DRESSED.map(({ bone, from, to, radius }) => {
    const [jointX, jointY, jointZ] = JOINTS[bone].at;
    const inWorld = ([x, y, z]: Spot): Vector3 => new Vector3(x - jointX, y - jointY, z - jointZ).applyMatrix4(bones[bone].matrixWorld);
    return { from: inWorld(from), to: inWorld(to), radius };
  });
}
