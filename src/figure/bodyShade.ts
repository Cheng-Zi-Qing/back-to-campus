import { Vector3 } from "three";
import type { Limb } from "../atmosphere/figureShade";
import type { FigureBody } from "./body";
import { ASIDE, JOINTS, SIDES, signOf } from "./skeleton";
import type { Bone, Side } from "./skeleton";

type Spot = readonly [x: number, y: number, z: number];
type Rounded = Readonly<{ bone: Bone; from: Spot; to: Spot; radius: number }>;

const sideOfBody = (side: Side): readonly Rounded[] => {
  const [arm, leg] = [signOf(side) * ASIDE.shoulder, signOf(side) * ASIDE.hip];
  const own = signOf(side);
  return [
    { bone: "chest", from: [own * 0.085, 1.381, -0.01], to: [own * 0.08, 1.134, -0.022], radius: 0.103 },
    { bone: "hips", from: [own * 0.075, 1.102, -0.024], to: [own * 0.075, 0.978, -0.014], radius: 0.138 },
    { bone: `${side}Arm`, from: [arm, 1.395, -0.032], to: [arm, 1.211, -0.047], radius: 0.074 },
    { bone: `${side}Forearm`, from: [arm, 1.13, -0.032], to: [arm, 0.905, -0.035], radius: 0.043 },
    { bone: `${side}Hand`, from: [arm, 0.811, -0.018], to: [arm, 0.709, -0.03], radius: 0.041 },
    { bone: `${side}Thigh`, from: [leg, 0.889, 0.012], to: [leg * 1.05, 0.625, -0.037], radius: 0.108 },
    { bone: `${side}Shin`, from: [leg, 0.506, 0.033], to: [leg, 0.136, 0.008], radius: 0.055 },
    { bone: `${side}Foot`, from: [leg, 0.05, 0.038], to: [leg, 0.021, -0.156], radius: 0.052 },
  ];
};

const DRESSED: readonly Rounded[] = [
  ...SIDES.flatMap(sideOfBody),
  { bone: "spine", from: [0, 1.296, -0.024], to: [0, 1.045, -0.03], radius: 0.126 },
  { bone: "hips", from: [0, 0.986, -0.082], to: [0, 0.995, 0.02], radius: 0.123 },
  { bone: "hips", from: [-0.06, 0.93, 0.025], to: [0.06, 0.93, 0.025], radius: 0.08 },
  { bone: "chest", from: [-0.13, 1.444, -0.002], to: [0.13, 1.432, -0.02], radius: 0.082 },
  { bone: "neck", from: [0, 1.476, 0.008], to: [0, 1.574, -0.02], radius: 0.082 },
  { bone: "head", from: [0, 1.708, -0.068], to: [0, 1.69, -0.028], radius: 0.122 },
  { bone: "head", from: [-0.03, 1.612, -0.114], to: [0.03, 1.621, -0.126], radius: 0.094 },
];

export function limbsOf({ bones }: Pick<FigureBody, "bones">): readonly Limb[] {
  return DRESSED.map(({ bone, from, to, radius }) => {
    const [jointX, jointY, jointZ] = JOINTS[bone].at;
    const inWorld = ([x, y, z]: Spot): Vector3 => new Vector3(x - jointX, y - jointY, z - jointZ).applyMatrix4(bones[bone].matrixWorld);
    return { from: inWorld(from), to: inWorld(to), radius };
  });
}
