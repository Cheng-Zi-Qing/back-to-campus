import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { cycleMeters, feetOf, gaitOf } from "./gait";
import type { Foot } from "./gait";
import { FOOT, hipJoint, JOINT, LEG, signOf, turnBy } from "./skeleton";
import type { Bone, Pose, Side } from "./skeleton";
import { softSinks } from "./softSink";

export { cycleMeters, footOfStep } from "./gait";
export { turnBy } from "./skeleton";

type Arm = Readonly<{ forward: number; out: number; twist?: number; bend: number; inward?: number; wrist?: number; palmDown?: number }>;
type Trunk = Readonly<{ hips: Vector3; hipsTurn: Quaternion; spine: Quaternion; chest: Quaternion; neck: Quaternion; head: Quaternion }>;
type Shape = Readonly<{ trunk: Trunk; feet: Readonly<Record<Side, Foot>>; arms: Readonly<Record<Side, Arm>>; knees?: Vector3 | undefined }>;

const { smoothstep, lerp, clamp } = MathUtils;
const TOES_LEAVE = 0.05;
const LONGEST_REACH = 0.997;
const AHEAD = new Vector3(0, 0, -1);
const ARM_SWING = { middle: -0.05, reach: 0.4, other: 0.9, late: 0.015, bend: 0.2, bendMore: 0.2, elbowLate: 0.07, wrist: 0.16, wristLate: 0.13, out: 0.105 } as const;
export const DECK_TOP = 0.115;
const KICK = { from: -0.24, to: 0.4, aside: 0.17, reach: 0.64 } as const;
export const PUSHES_AT = new Vector3(KICK.aside, 0, (KICK.from + KICK.to) / 2);

export function poseWalking({ phase, speed, groundUnder, crouch = 0 }: Readonly<{ phase: number; speed: number; groundUnder: Readonly<Record<Side, number>>; crouch?: number }>): Pose {
  const gait = gaitOf(cycleMeters(speed));
  const { share } = gait;
  const { at, turn } = gait.hipsAt(phase);
  const feet = feetOf(gait, phase);
  for (const side of ["left", "right"] as const) feet[side].ankle.y += groundUnder[side];
  const lowest = Math.min(groundUnder.left, groundUnder.right);
  const swungAt = (late: number): number => Math.cos((phase - late) * Math.PI * 2);
  const armOf = (side: Side): Arm => {
    const [ahead, reach] = [side === "left" ? 1 : -1, share * (side === "left" ? 1 : ARM_SWING.other)];
    const at = (late: number): number => ahead * swungAt(late);
    return { forward: ARM_SWING.middle + ARM_SWING.reach * reach * at(ARM_SWING.late), out: ARM_SWING.out, twist: 0.1, bend: ARM_SWING.bend + ARM_SWING.bendMore * reach * (1 + at(ARM_SWING.elbowLate)), wrist: ARM_SWING.wrist * reach * at(ARM_SWING.wristLate) };
  };
  return poseOf({
    trunk: {
      hips: at.add(new Vector3(0, lowest - crouch, 0)), hipsTurn: turn,
      spine: turnBy(-0.03 * share, -0.08 * share * swungAt(0.02), -0.045 * share * Math.sin((phase - 0.03) * Math.PI * 2)),
      chest: turnBy(-0.03 * share + 0.016 * share * Math.cos((phase - 0.09) * Math.PI * 4), -0.15 * share * swungAt(0.05), -0.035 * share * Math.sin((phase - 0.06) * Math.PI * 2)),
      neck: turnBy(0.045 * share, 0.07 * share * swungAt(0.05), 0.012 * share * Math.sin((phase - 0.06) * Math.PI * 2)), head: turnBy(0.012 - 0.014 * share * Math.cos((phase - 0.11) * Math.PI * 4), 0.035 * share * swungAt(0.06), 0),
    },
    feet,
    arms: { left: armOf("left"), right: armOf("right") },
  });
}

const ARMS_HANG = { armsOut: 0.349, forearmsInward: 0.2 } as const;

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
    arms: { left: { forward: -0.05, out: ARMS_HANG.armsOut - 0.01 + 0.008 * breath, bend: 0.24, inward: ARMS_HANG.forearmsInward }, right: { forward: -0.07, out: ARMS_HANG.armsOut + 0.01 + 0.008 * breath, bend: 0.28, inward: ARMS_HANG.forearmsInward } },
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

const PALMS_DOWN = 1.6;
const STEPS_ON = { high: 0.1, aside: 0.05 } as const;
const CLEAR_OF_THE_THIGH = { out: 0.4, eased: 0.08 } as const;
const keptOut = (out: number): number => { const { out: least, eased } = CLEAR_OF_THE_THIGH; return least + (out - least + Math.hypot(out - least, eased)) / 2; };
const SITS = { faces: -1.12, back: 0.08, backWithCrouch: 0.42, hinge: 0.35, hingeWithCrouch: 1.7, neck: 0.2, neckWithCrouch: 0.9, head: 0.17, headWithCrouch: 0.7, low: 0.1 } as const;

function rode({ kick, speed, sideways, crouch, lean, seconds, across = 0, pushesOn = 0 }: Riding, { kickShare, sunk }: Readonly<{ kickShare: number; sunk: number }>): Stood {
  const roll = boardRollOf(lean) + across;
  const pushed = kickingFoot(kick, { speed, share: kickShare });
  const front: Foot = onDeck(lerp(STANDS.pushing, STANDS.front, sideways), { yaw: lerp(-0.12, -1.1, sideways), roll });
  const kicked: Foot = { ankle: new Vector3(KICK.aside, JOINT.ankle + pushesOn + pushed.lift + 0.055 * -Math.min(0, pushed.pitch), pushed.z), turn: turnBy(pushed.pitch), toes: Math.max(0, -pushed.pitch) * (1 - smoothstep(pushed.lift, 0, TOES_LEAVE)) };
  const rested: Foot = onDeck(STANDS.back, { yaw: -1.42, roll });
  const back: Foot = { ankle: kicked.ankle.clone().lerp(rested.ankle, sideways), turn: kicked.turn.clone().slerp(rested.turn, sideways), toes: (kicked.toes ?? 0) * (1 - sideways) };
  back.ankle.add(new Vector3(STEPS_ON.aside, STEPS_ON.high, 0).multiplyScalar(Math.sin(sideways * Math.PI)));
  const low = lerp(0.1 + Math.max(0, sunk - crouch), SITS.low + 0.012 * Math.min(speed, 9), sideways) + crouch;
  const drift = Math.sin(seconds * 1.9) * 0.05;
  const push = Math.sin(kick * Math.PI * 2) * (1 - sideways);
  const seat = new Vector3(0, 0, 1).applyQuaternion(turnBy(0, SITS.faces)).multiplyScalar(SITS.back + SITS.backWithCrouch * crouch);
  return stoodOf({
    trunk: {
      hips: new Vector3(lerp(0.045, seat.x, sideways), JOINT.hips + DECK_TOP - low, lerp(-0.08, seat.z, sideways)),
      hipsTurn: turnBy(lerp(-0.44, -SITS.hinge - crouch * SITS.hingeWithCrouch, sideways), lerp(0, SITS.faces, sideways), lerp(0.04, 0, sideways)),
      spine: turnBy(lerp(-0.05, -0.03, sideways), 0.12 * sideways), chest: turnBy(0.02, 0.3 * sideways + 0.1 * push), neck: turnBy(lerp(0.22, SITS.neck + crouch * SITS.neckWithCrouch, sideways), 0.28 * sideways), head: turnBy(lerp(0.2, SITS.head + crouch * SITS.headWithCrouch, sideways), 0.36 * sideways),
    },
    feet: { left: front, right: back },
    knees: new Vector3(lerp(0, 0.72, sideways), 0, -1).normalize(),
    arms: {
      left: { forward: lerp(0.15 - 0.55 * push, 0.12 + crouch * 0.5, sideways), out: lerp(0.24, keptOut(0.62 + drift - lean * 0.6 + crouch * 0.5), sideways), bend: lerp(0.65, 0.42, sideways), palmDown: PALMS_DOWN * sideways },
      right: { forward: lerp(0.15 + 0.55 * push, 0.16 + crouch * 0.5, sideways), out: lerp(0.24, keptOut(0.5 - drift + lean * 0.6 + crouch * 0.5), sideways), bend: lerp(0.65, 0.55, sideways), palmDown: PALMS_DOWN * sideways },
    },
  });
}

const KICK_LOOKED_AT = 136;
const KICK_EASED_OVER = 36;
const KICK_SPARE = 0.003;
const SPEEDS_APART = 0.25;
const kickSinks = new Map<string, readonly number[]>();

function sinksOfKick(speed: number, kickShare: number): readonly number[] {
  const near = Math.round(speed / SPEEDS_APART) * SPEEDS_APART;
  const name = `${near} ${kickShare}`;
  const known = kickSinks.get(name);
  if (known !== undefined) return known;
  const over = Array.from({ length: KICK_LOOKED_AT }, (_, moment) => {
    const { hips, feet, upper } = rode({ kick: moment / KICK_LOOKED_AT, speed: near, sideways: 0, crouch: 0, lean: 0, seconds: 0 }, { kickShare, sunk: 0 });
    return Math.max(0, hips.y - hipsWithinReach({ hips, feet, hipsTurn: upper.hips })) + KICK_SPARE;
  });
  const soft = softSinks(over, KICK_EASED_OVER);
  kickSinks.set(name, soft);
  return soft;
}

function sunkAt(kick: number, sinks: readonly number[]): number {
  const [moment, share] = [Math.floor(kick * sinks.length), (kick * sinks.length) % 1];
  const at = (off: number): number => sinks[(moment + off + sinks.length) % sinks.length] ?? 0;
  const [before, from, to, after] = [at(-1), at(0), at(1), at(2)];
  return ((1 - share) ** 3 * before + (3 * share ** 3 - 6 * share ** 2 + 4) * from + (-3 * share ** 3 + 3 * share ** 2 + 3 * share + 1) * to + share ** 3 * after) / 6;
}

export function poseRiding(riding: Riding, kickShare: number): Pose {
  const sunk = riding.sideways === 1 ? 0 : sunkAt(riding.kick, sinksOfKick(riding.speed, kickShare));
  return standOn(rode(riding, { kickShare, sunk }));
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

function stoodOf({ trunk: { hips, hipsTurn, spine, chest, neck, head }, feet, arms, knees = AHEAD }: Shape): Stood {
  const armOf = (side: Side): Partial<Record<Bone, Quaternion>> => {
    const { forward, out, twist = 0.25, bend, inward = 0, wrist = 0, palmDown = 0 } = arms[side];
    const rolled = turnBy(0, signOf(side) * palmDown * 0.5);
    return { [`${side}Arm`]: turnBy(forward, signOf(side) * twist, signOf(side) * out), [`${side}Forearm`]: turnBy(bend, 0, -signOf(side) * inward).multiply(rolled), [`${side}Hand`]: rolled.clone().multiply(turnBy(0.08 + wrist, 0, -signOf(side) * 0.06)) };
  };
  return { hips, feet, knees, upper: { hips: hipsTurn, spine, chest, neck, head, ...armOf("left"), ...armOf("right") } as UpperBody };
}

const poseOf = (shape: Shape): Pose => standOn(stoodOf(shape));

export type UpperBody = Readonly<Record<Exclude<Bone, `${Side}${"Thigh" | "Shin" | "Foot" | "Toe"}`>, Quaternion>>;
type Stood = Readonly<{ hips: Vector3; feet: Readonly<Record<Side, Foot>>; knees?: Vector3; upper: UpperBody }>;

export const hipsWithinReach = ({ hips, hipsTurn, feet }: Readonly<{ hips: Vector3; hipsTurn: Quaternion; feet: Readonly<Record<Side, Foot>> }>): number =>
  Math.min(hips.y, ...(["left", "right"] as const).map((side) => highestHips(hips, { hipsTurn, side, ankle: feet[side].ankle })));

export function standOn({ hips, feet, knees = AHEAD, upper }: Stood): Pose {
  const settled = new Vector3(hips.x, hipsWithinReach({ hips, hipsTurn: upper.hips, feet }), hips.z);
  const legOf = (side: Side): Partial<Record<Bone, Quaternion>> => bendLeg(settled, { hipsTurn: upper.hips, side, foot: feet[side], knees });
  return { hips: settled, turns: { ...upper, ...legOf("left"), ...legOf("right"), leftToe: turnBy(feet.left.toes), rightToe: turnBy(feet.right.toes) } as Record<Bone, Quaternion> };
}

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
