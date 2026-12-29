import { Euler, Quaternion, Vector3 } from "three";
import measured from "./bodies/joints.json";

export const BONES = ["hips", "spine", "chest", "neck", "head", "leftArm", "leftForearm", "leftHand", "rightArm", "rightForearm", "rightHand", "leftThigh", "leftShin", "leftFoot", "rightThigh", "rightShin", "rightFoot", "leftToe", "rightToe"] as const;
export type Bone = (typeof BONES)[number];
export type Side = "left" | "right";
export const SIDES: readonly Side[] = ["left", "right"];
export const signOf = (side: Side): number => (side === "left" ? -1 : 1);

export const TALL = 1.78;
export const { joint: JOINT, behind: BEHIND, aside: ASIDE, foot: OWN_FOOT, skull: SKULL } = measured;
export const BINDS: Readonly<Record<string, readonly number[]>> = measured.binds;
export const LEG = { thigh: JOINT.hips - JOINT.knee, shin: JOINT.knee - JOINT.ankle } as const;
export const FOOT = { heel: OWN_FOOT.heel, ball: OWN_FOOT.ball, middle: 0.05 } as const;

const TOE_HEIGHT = 0.012;

export const turnBy = (x = 0, y = 0, z = 0): Quaternion => new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
export const hipJoint = (side: Side, hipsTurn: Quaternion): Vector3 => new Vector3(signOf(side) * ASIDE.hip, 0, 0).applyQuaternion(hipsTurn);

type Joint = Readonly<{ parent: Bone | undefined; at: readonly [number, number, number] }>;
const limb = (side: Side): Readonly<Partial<Record<Bone, Joint>>> => {
  const out = signOf(side);
  return {
    [`${side}Arm`]: { parent: "chest", at: [out * ASIDE.shoulder, JOINT.shoulder, BEHIND.shoulder] },
    [`${side}Forearm`]: { parent: `${side}Arm`, at: [out * ASIDE.shoulder, JOINT.elbow, BEHIND.shoulder] },
    [`${side}Hand`]: { parent: `${side}Forearm`, at: [out * ASIDE.shoulder, JOINT.wrist, BEHIND.shoulder] },
    [`${side}Thigh`]: { parent: "hips", at: [out * ASIDE.hip, JOINT.hips, 0] },
    [`${side}Shin`]: { parent: `${side}Thigh`, at: [out * ASIDE.hip, JOINT.knee, 0] },
    [`${side}Foot`]: { parent: `${side}Shin`, at: [out * ASIDE.hip, JOINT.ankle, 0] },
    [`${side}Toe`]: { parent: `${side}Foot`, at: [out * ASIDE.hip, TOE_HEIGHT, -FOOT.ball] },
  };
};
export const JOINTS = {
  hips: { parent: undefined, at: [0, JOINT.hips, 0] },
  spine: { parent: "hips", at: [0, JOINT.spine, BEHIND.spine] },
  chest: { parent: "spine", at: [0, JOINT.chest, BEHIND.chest] },
  neck: { parent: "chest", at: [0, JOINT.neck, BEHIND.neck] },
  head: { parent: "neck", at: [0, JOINT.head, BEHIND.head] },
  ...limb("left"),
  ...limb("right"),
} as Readonly<Record<Bone, Joint>>;

export type Pose = Readonly<{ hips: Vector3; turns: Readonly<Record<Bone, Quaternion>> }>;

export function blendPoses(from: Pose, to: Pose, share: number): Pose {
  if (share <= 0) return from;
  if (share >= 1) return to;
  return { hips: from.hips.clone().lerp(to.hips, share), turns: Object.fromEntries(BONES.map((bone) => [bone, from.turns[bone].clone().slerp(to.turns[bone], share)])) as Record<Bone, Quaternion> };
}

export const placesOf = (pose: Pose): Readonly<Record<Bone, Vector3>> => standOf(pose).placed;
export const turnsOf = (pose: Pose): Readonly<Record<Bone, Quaternion>> => standOf(pose).turned;

function standOf({ hips, turns }: Pose): Readonly<{ placed: Readonly<Record<Bone, Vector3>>; turned: Readonly<Record<Bone, Quaternion>> }> {
  const placed = {} as Record<Bone, Vector3>;
  const turned = {} as Record<Bone, Quaternion>;
  for (const bone of BONES) {
    const { parent, at } = JOINTS[bone];
    if (parent === undefined) [placed[bone], turned[bone]] = [hips.clone(), turns[bone].clone()];
    else {
      const from = JOINTS[parent].at;
      placed[bone] = new Vector3(at[0] - from[0], at[1] - from[1], at[2] - from[2]).applyQuaternion(turned[parent]).add(placed[parent]);
      turned[bone] = turned[parent].clone().multiply(turns[bone]);
    }
  }
  return { placed, turned };
}
