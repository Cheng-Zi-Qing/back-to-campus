import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { ASIDE, FOOT, JOINT, LEG, signOf } from "./skeleton";
import type { Bone, Pose, Side } from "./skeleton";

type Foot = Readonly<{ ankle: Vector3; turn: Quaternion }>;
type Arm = Readonly<{ forward: number; out: number; twist?: number; bend: number }>;
type Trunk = Readonly<{ hips: Vector3; hipsTurn: Quaternion; spine: Quaternion; chest: Quaternion; neck: Quaternion; head: Quaternion }>;
type Shape = Readonly<{ trunk: Trunk; feet: Readonly<Record<Side, Foot>>; arms: Readonly<Record<Side, Arm>>; knees?: Vector3 | undefined }>;

const { smoothstep, lerp, clamp } = MathUtils;
const LONGEST_REACH = 0.997;
const AHEAD = new Vector3(0, 0, -1);
const STANCE_SHARE = 0.6;
const HEEL_FIRST = 0.34;
const PUSH_OFF = 1;
const FLAT_FROM = 0.16;
const HEEL_LIFTS_FROM = 0.68;
const LANDS_AHEAD = 0.43;
const ARM_SWING = { middle: -0.04, reach: 0.4, bend: 0.22, bendMore: 0.16, out: 0.115 } as const;
export const DECK_TOP = 0.115;
const KICK = { from: -0.12, to: 0.52, aside: 0.17, reach: 0.64 } as const;
export const PUSHES_AT = new Vector3(KICK.aside, 0, (KICK.from + KICK.to) / 2);

export const turnBy = (x = 0, y = 0, z = 0): Quaternion => new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
export const cycleMeters = (speed: number): number => 0.72 + 0.36 * speed;

export function footOfStep(phase: number, { cycle, side }: Readonly<{ cycle: number; side: Side }>): Foot {
  const x = signOf(side) * ASIDE.hip * 0.8;
  const reach = cycle * STANCE_SHARE;
  const standing = (share: number): Foot => {
    const ground = reach * (share - LANDS_AHEAD);
    const pitch = HEEL_FIRST * reachShare(cycle) * (1 - smoothstep(share, 0, FLAT_FROM)) - PUSH_OFF * reachShare(cycle) * smoothstep(share, HEEL_LIFTS_FROM, 1);
    const pivot = pitch >= 0 ? FOOT.heel : -FOOT.ball;
    const [up, back] = [JOINT.ankle * Math.cos(pitch) + pivot * Math.sin(pitch), JOINT.ankle * Math.sin(pitch) - pivot * Math.cos(pitch)];
    return { ankle: new Vector3(x, up, ground + pivot + back), turn: turnBy(pitch) };
  };
  if (phase < STANCE_SHARE) return standing(phase / STANCE_SHARE);
  const swing = (phase - STANCE_SHARE) / (1 - STANCE_SHARE);
  const [left, lands] = [standing(1), standing(0)];
  const eased = smoothstep(swing, 0, 1);
  const ankle = left.ankle.clone().lerp(lands.ankle, eased);
  ankle.y += Math.sin(swing * Math.PI) * 0.062 * reachShare(cycle);
  return { ankle, turn: left.turn.clone().slerp(lands.turn, smoothstep(swing, 0.05, 0.85)) };
}

const reachShare = (cycle: number): number => clamp((cycle - 0.72) / 0.68, 0, 1);

export function poseWalking({ phase, speed, groundUnder, crouch = 0 }: Readonly<{ phase: number; speed: number; groundUnder: Readonly<Record<Side, number>>; crouch?: number }>): Pose {
  const cycle = cycleMeters(speed);
  const share = reachShare(cycle);
  const swing = Math.cos(phase * Math.PI * 2);
  const feet = { left: footOfStep((phase + 0.5) % 1, { cycle, side: "left" }), right: footOfStep(phase, { cycle, side: "right" }) };
  for (const side of ["left", "right"] as const) feet[side].ankle.y += groundUnder[side];
  const lowest = Math.min(groundUnder.left, groundUnder.right);
  const bob = 0.017 * share * Math.cos((phase - 0.05) * Math.PI * 4);
  const armOf = (forward: number): Arm => ({ forward: ARM_SWING.middle + ARM_SWING.reach * share * forward, out: ARM_SWING.out, twist: 0.1, bend: ARM_SWING.bend + ARM_SWING.bendMore * share * (1 + forward) });
  return poseOf({
    trunk: {
      hips: new Vector3(0.018 * share * Math.sin(phase * Math.PI * 2 + 0.3), JOINT.hips - 0.01 - 0.012 * share - bob + lowest - crouch, 0),
      hipsTurn: turnBy(-0.02 * share, 0.12 * share * swing, 0.035 * share * Math.sin(phase * Math.PI * 2)),
      spine: turnBy(-0.025 * share, -0.09 * share * swing), chest: turnBy(-0.02 * share, -0.17 * share * swing), neck: turnBy(0.035 * share, 0.09 * share * swing), head: turnBy(0.01, 0.04 * share * swing),
    },
    feet,
    arms: { left: armOf(swing), right: armOf(-swing) },
  });
}

export function poseStanding({ seconds, groundUnder, crouch = 0 }: Readonly<{ seconds: number; groundUnder: Readonly<Record<Side, number>>; crouch?: number }>): Pose {
  const breath = Math.sin(seconds * 1.6);
  const shift = 0.85 + 0.15 * Math.sin(seconds * 0.31);
  const footAt = (side: Side, { turn, x, z }: Readonly<{ turn: number; x: number; z: number }>): Foot => ({ ankle: new Vector3(x, JOINT.ankle + groundUnder[side], z), turn: turnBy(0, -signOf(side) * turn) });
  return poseOf({
    trunk: {
      hips: new Vector3(0.038 * shift, JOINT.hips - 0.006 + Math.min(groundUnder.left, groundUnder.right) - crouch, 0.006), hipsTurn: turnBy(0.03, 0.05, 0.06 * shift),
      spine: turnBy(0.01 + 0.006 * breath, -0.03, -0.055 * shift), chest: turnBy(0.03 + 0.01 * breath, -0.05, -0.045 * shift), neck: turnBy(-0.02, 0.02, 0.02), head: turnBy(-0.02 - 0.01 * breath, 0.07 + 0.07 * Math.sin(seconds * 0.23), 0.02),
    },
    feet: { left: footAt("left", { turn: 0.36, x: -0.135, z: -0.06 }), right: footAt("right", { turn: 0.16, x: 0.09, z: 0.03 }) },
    arms: { left: { forward: 0.06, out: 0.17 + 0.008 * breath, bend: 0.24 }, right: { forward: -0.07, out: 0.19 + 0.008 * breath, bend: 0.28 } },
  });
}

const ROLLS_WITH_LEAN = 0.55;
export const boardRollOf = (lean: number): number => lean * ROLLS_WITH_LEAN;

export type Riding = Readonly<{ kick: number; speed: number; sideways: number; crouch: number; lean: number; seconds: number; across?: number; pushesOn?: number }>;

export function kickingFoot(kick: number, { speed, share }: Readonly<{ speed: number; share: number }>): Readonly<{ z: number; lift: number; pitch: number }> {
  const seconds = Math.min(share, KICK.reach / Math.max(speed, 1.5));
  const from = (share - seconds) / 2;
  if (kick >= from && kick <= from + seconds) {
    const along = (kick - from) / seconds;
    return { z: lerp(KICK.from, KICK.to, along), lift: 0, pitch: -0.75 * smoothstep(along, 0.55, 1) };
  }
  const swing = kick > from ? (kick - from - seconds) / (1 - seconds) : (kick + 1 - from - seconds) / (1 - seconds);
  return { z: lerp(KICK.to, KICK.from, smoothstep(swing, 0.05, 0.95)) + 0.1 * Math.sin(swing * Math.PI * 2) * (1 - swing), lift: 0.17 * Math.sin(Math.PI * Math.min(1, swing * 1.02)) ** 0.8, pitch: lerp(-0.75, 0.05, smoothstep(swing, 0, 0.7)) };
}

const STANDS = { pushing: -0.1, front: -0.19, back: 0.19 } as const;

function onDeck(z: number, { yaw, roll }: Readonly<{ yaw: number; roll: number }>): Foot {
  const [flat, leaned] = [turnBy(0, yaw), turnBy(0, 0, roll)];
  const ankle = new Vector3(0, JOINT.ankle, FOOT.middle).applyQuaternion(flat).add(new Vector3(0, DECK_TOP, z)).applyQuaternion(leaned);
  return { ankle, turn: leaned.multiply(flat) };
}

export function poseRiding({ kick, speed, sideways, crouch, lean, seconds, across = 0, pushesOn = 0 }: Riding, kickShare: number): Pose {
  const roll = boardRollOf(lean) + across;
  const pushed = kickingFoot(kick, { speed, share: kickShare });
  const reachDown = pushed.lift === 0 ? 1 : 0;
  const front: Foot = onDeck(lerp(STANDS.pushing, STANDS.front, sideways), { yaw: lerp(-0.12, -1.1, sideways), roll });
  const kicked: Foot = { ankle: new Vector3(KICK.aside, JOINT.ankle + pushesOn + pushed.lift + 0.055 * -Math.min(0, pushed.pitch), pushed.z), turn: turnBy(pushed.pitch) };
  const rested: Foot = onDeck(STANDS.back, { yaw: -1.42, roll });
  const back: Foot = { ankle: kicked.ankle.clone().lerp(rested.ankle, sideways), turn: kicked.turn.clone().slerp(rested.turn, sideways) };
  back.ankle.y += Math.sin(sideways * Math.PI) * 0.1;
  const low = lerp(0.1 + 0.035 * reachDown, 0.075 + 0.012 * Math.min(speed, 9), sideways) + crouch;
  const drift = Math.sin(seconds * 1.9) * 0.05;
  const push = Math.sin(kick * Math.PI * 2) * (1 - sideways);
  return poseOf({
    trunk: {
      hips: new Vector3(lerp(0.045, 0.05 + 0.25 * crouch, sideways), JOINT.hips + DECK_TOP - low, lerp(-0.1, 0, sideways)),
      hipsTurn: turnBy(lerp(-0.44, -0.2 - crouch * 0.9, sideways), lerp(0, -1.12, sideways), lerp(0.04, 0, sideways)),
      spine: turnBy(lerp(-0.05, -0.06 - crouch * 0.5, sideways), 0.12 * sideways), chest: turnBy(lerp(0.02, -0.03, sideways), 0.3 * sideways + 0.1 * push), neck: turnBy(lerp(0.22, 0.16 + crouch * 0.6, sideways), 0.28 * sideways), head: turnBy(lerp(0.2, 0.12 + crouch * 0.5, sideways), 0.36 * sideways),
    },
    feet: { left: front, right: back },
    knees: new Vector3(lerp(0, 0.72, sideways), 0, -1).normalize(),
    arms: {
      left: { forward: lerp(0.15 - 0.55 * push, 0.12 + crouch * 0.5, sideways), out: lerp(0.24, 0.62 + drift - lean * 0.6 + crouch * 0.5, sideways), bend: lerp(0.65, 0.42, sideways) },
      right: { forward: lerp(0.15 + 0.55 * push, 0.16 + crouch * 0.5, sideways), out: lerp(0.24, 0.5 - drift + lean * 0.6 + crouch * 0.5, sideways), bend: lerp(0.65, 0.55, sideways) },
    },
  });
}

export function poseFlying({ seconds, swing, sideSwing }: Readonly<{ seconds: number; swing: number; sideSwing: number }>): Pose {
  const float = Math.sin(seconds * 1.3) * 0.035;
  const leg = (side: Side, drop: number): Foot => ({
    ankle: new Vector3(signOf(side) * 0.105 + sideSwing * 0.35, JOINT.ankle + 0.05 + drop, 0.1 + swing * 0.5 + float * signOf(side)), turn: turnBy(-0.62, -signOf(side) * 0.12),
  });
  return poseOf({
    trunk: { hips: new Vector3(0, JOINT.hips, 0), hipsTurn: turnBy(0.05, 0, 0), spine: turnBy(-0.04 + float * 0.3), chest: turnBy(0.03), neck: turnBy(0.05), head: turnBy(0.05, 0, 0) },
    feet: { left: leg("left", 0.0), right: leg("right", 0.07) },
    arms: { left: { forward: 0.34 + float, out: 0.36 + float, bend: 0.75 }, right: { forward: 0.34 - float, out: 0.36 + float, bend: 0.75 } },
  });
}

export function poseLeaping(rising: number): Pose {
  const tuck = 0.12 + 0.1 * clamp(rising, 0, 1);
  return poseOf({
    trunk: { hips: new Vector3(0, JOINT.hips, 0), hipsTurn: turnBy(-0.12), spine: turnBy(-0.06), chest: turnBy(0.02), neck: turnBy(0.08), head: turnBy(0.04) },
    feet: { left: { ankle: new Vector3(-0.1, JOINT.ankle + tuck, -0.1), turn: turnBy(-0.35) }, right: { ankle: new Vector3(0.1, JOINT.ankle + tuck * 0.6, 0.12), turn: turnBy(-0.6) } },
    arms: { left: { forward: 0.5, out: 0.45, bend: 0.7 }, right: { forward: 0.15, out: 0.5, bend: 0.6 } },
  });
}

function poseOf({ trunk: { hips, hipsTurn, spine, chest, neck, head }, feet, arms, knees = AHEAD }: Shape): Pose {
  const low = Math.min(hips.y, ...(["left", "right"] as const).map((side) => highestHips(hips, { hipsTurn, side, ankle: feet[side].ankle })));
  const settled = new Vector3(hips.x, low, hips.z);
  const armOf = (side: Side): Partial<Record<Bone, Quaternion>> => {
    const { forward, out, twist = 0.25, bend } = arms[side];
    return { [`${side}Arm`]: turnBy(forward, signOf(side) * twist, signOf(side) * out), [`${side}Forearm`]: turnBy(bend, 0, 0), [`${side}Hand`]: turnBy(0.08, 0, -signOf(side) * 0.06) };
  };
  const legOf = (side: Side): Partial<Record<Bone, Quaternion>> => bendLeg(settled, { hipsTurn, side, foot: feet[side], knees });
  return { hips: settled, turns: { hips: hipsTurn, spine, chest, neck, head, ...armOf("left"), ...armOf("right"), ...legOf("left"), ...legOf("right") } as Record<Bone, Quaternion> };
}

const hipJoint = (side: Side, hipsTurn: Quaternion): Vector3 => new Vector3(signOf(side) * ASIDE.hip, 0, 0).applyQuaternion(hipsTurn);

function highestHips(hips: Vector3, { hipsTurn, side, ankle }: Readonly<{ hipsTurn: Quaternion; side: Side; ankle: Vector3 }>): number {
  const joint = hipJoint(side, hipsTurn);
  const level = Math.hypot(hips.x + joint.x - ankle.x, hips.z + joint.z - ankle.z);
  const reach = (LEG.thigh + LEG.shin) * LONGEST_REACH;
  return ankle.y - joint.y + Math.sqrt(Math.max(0, reach * reach - level * level));
}

function bendLeg(hips: Vector3, { hipsTurn, side, foot, knees }: Readonly<{ hipsTurn: Quaternion; side: Side; foot: Foot; knees: Vector3 }>): Partial<Record<Bone, Quaternion>> {
  const joint = hips.clone().add(hipJoint(side, hipsTurn));
  const way = foot.ankle.clone().sub(joint);
  const long = clamp(way.length(), Math.abs(LEG.thigh - LEG.shin) + 0.05, (LEG.thigh + LEG.shin) * 0.9999);
  way.normalize();
  const ahead = knees.clone().addScaledVector(way, -knees.dot(way)).normalize();
  const atHip = Math.acos(clamp((LEG.thigh ** 2 + long ** 2 - LEG.shin ** 2) / (2 * LEG.thigh * long), -1, 1));
  const knee = way.clone().multiplyScalar(Math.cos(atHip) * LEG.thigh).addScaledVector(ahead, Math.sin(atHip) * LEG.thigh);
  const across = way.clone().cross(ahead).normalize();
  const thigh = along(knee, across);
  const shin = along(way.clone().multiplyScalar(long).sub(knee), across);
  return { [`${side}Thigh`]: hipsTurn.clone().invert().multiply(thigh), [`${side}Shin`]: thigh.clone().invert().multiply(shin), [`${side}Foot`]: shin.clone().invert().multiply(foot.turn) };
}

function along(bone: Vector3, across: Vector3): Quaternion {
  const up = bone.clone().normalize().negate();
  const back = across.clone().cross(up).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, up, back));
}
