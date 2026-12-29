import { MathUtils, Quaternion, Vector3 } from "three";
import { ASIDE, FOOT, hipJoint, JOINT, LEG, signOf, SIDES, turnBy } from "./skeleton";
import type { Side } from "./skeleton";

export type Foot = Readonly<{ ankle: Vector3; turn: Quaternion; toes?: number }>;
export type Hips = Readonly<{ at: Vector3; turn: Quaternion }>;
export type Gait = Readonly<{ share: number; hipsAt: (phase: number) => Hips; footAt: (phase: number, side: Side) => Foot }>;
type Bend = Readonly<{ thigh: number; knee: number }>;
type Rate = readonly [value: number, rate: number];

const { smoothstep, lerp, clamp } = MathUtils;
const STANCE_SHARE = 0.6;
const STRIDE = { shortest: 0.6, longest: 1.5149, perRootOfSpeed: 1.1836 } as const;
const ROLL = { heelFirst: 0.4807, flatFrom: 0.1514, heelLiftsFrom: 0.7317, pushOff: 1.1433, landsAhead: 0.4304 } as const;
const STANDING_KNEE = { lands: 0.0101, gives: 0.4527, givesAt: 0.3371, straight: 0.174, straightAt: 0.3736, yieldsFrom: 0.5953, yields: 0.3, changesFeet: 0.0975 } as const;
const SWINGING_KNEE = { mostAt: 0.1755, most: 1.0073 } as const;
const PELVIS = { ahead: -0.02, yaw: 0.13, drops: 0.06, sways: 0.018, swaysEarly: 0.3 } as const;
const TOES_OUT = 0.09;
const APART = 0.68;
const FOOT_LEVEL_AT = 0.99;
const TOES_STRAIGHT_AT = 0.35;
const WAVE_SAMPLES = 24;
const REACHES = (LEG.thigh + LEG.shin) * 0.9985;
const CLEARS = 0.018;
const JUST = 0.004;
const round = Math.PI * 2;

export const cycleMeters = (speed: number): number => clamp(STRIDE.perRootOfSpeed * Math.sqrt(speed), STRIDE.shortest, STRIDE.longest);

const hermite = ([from, leaving]: Rate, [to, arriving]: Rate, share: number): number =>
  from * (2 * share ** 3 - 3 * share ** 2 + 1) + leaving * (share ** 3 - 2 * share ** 2 + share) + to * (3 * share ** 2 - 2 * share ** 3) + arriving * (share ** 3 - share ** 2);

function standingKnee(share: number, amount: number): number {
  const { lands, gives, givesAt, straight, straightAt, yieldsFrom, yields } = STANDING_KNEE;
  const loaded = lerp(straight, gives, amount);
  if (share < givesAt) return lerp(lands, loaded, smoothstep(share, 0, givesAt));
  return lerp(loaded, straight, smoothstep(share, givesAt, straightAt)) + yields * amount * Math.max(0, (share - yieldsFrom) / (1 / (2 * STANCE_SHARE) - yieldsFrom)) ** 2;
}

function standingFoot(share: number, { cycle, amount, side }: Readonly<{ cycle: number; amount: number; side: Side }>): Foot {
  const ground = cycle * STANCE_SHARE * (share - ROLL.landsAhead);
  const pitch = amount * (ROLL.heelFirst * (1 - smoothstep(share, 0, ROLL.flatFrom)) - ROLL.pushOff * smoothstep(share, ROLL.heelLiftsFrom, 1));
  const pivot = pitch >= 0 ? FOOT.heel : -FOOT.ball;
  const [up, back] = [JOINT.ankle * Math.cos(pitch) + pivot * Math.sin(pitch), JOINT.ankle * Math.sin(pitch) - pivot * Math.cos(pitch)];
  const out = turnBy(0, -signOf(side) * TOES_OUT);
  return { ankle: new Vector3(0, up, pivot + back).applyQuaternion(out).add(new Vector3(signOf(side) * ASIDE.hip * APART, 0, ground)), turn: out.multiply(turnBy(pitch)), toes: Math.max(0, -pitch) };
}

function bendTo(joint: Vector3, ankle: Vector3): Bend {
  const [ahead, down] = [joint.z - ankle.z, joint.y - ankle.y];
  const long = Math.min(Math.hypot(ahead, down), REACHES);
  const knee = Math.PI - Math.acos(clamp((LEG.thigh ** 2 + LEG.shin ** 2 - long ** 2) / (2 * LEG.thigh * LEG.shin), -1, 1));
  return { knee, thigh: Math.atan2(ahead, down) + Math.acos(clamp((LEG.thigh ** 2 + long ** 2 - LEG.shin ** 2) / (2 * LEG.thigh * long), -1, 1)) };
}

export function gaitOf(cycle: number): Gait {
  const amount = clamp((cycle - STRIDE.shortest) / (STRIDE.longest - STRIDE.shortest), 0, 1);
  const standing = (phase: number, side: Side): Foot => standingFoot(phase / STANCE_SHARE, { cycle, amount, side });
  const ownPhase = (phase: number, side: Side): number => (side === "right" ? phase : phase + 0.5) % 1;
  const swayed = (phase: number): Hips => ({
    at: new Vector3(PELVIS.sways * amount * Math.sin(phase * round + PELVIS.swaysEarly), 0, 0),
    turn: turnBy(PELVIS.ahead * amount, PELVIS.yaw * amount * Math.cos(phase * round), PELVIS.drops * amount * Math.sin(phase * round)),
  });
  const heightOver = (phase: number, { side, long }: Readonly<{ side: Side; long: number }>): number => {
    const { at, turn } = swayed(phase);
    const joint = hipJoint(side, turn).add(at);
    const { ankle } = standing(ownPhase(phase, side), side);
    return ankle.y - joint.y + Math.sqrt(Math.max(0, long ** 2 - (joint.x - ankle.x) ** 2 - (joint.z - ankle.z) ** 2));
  };
  const carriedBy = (phase: number, side: Side): number => {
    const knee = standingKnee(ownPhase(phase, side) / STANCE_SHARE, amount);
    return heightOver(phase, { side, long: Math.sqrt(LEG.thigh ** 2 + LEG.shin ** 2 + 2 * LEG.thigh * LEG.shin * Math.cos(knee)) });
  };
  const samples = Array.from({ length: WAVE_SAMPLES }, (_, index) => {
    const phase = index / WAVE_SAMPLES / 2;
    const lands = smoothstep(phase, 0, STANDING_KNEE.changesFeet);
    const height = lerp(lands < 1 ? carriedBy(phase, "left") : 0, carriedBy(phase, "right"), lands);
    const highest = Math.min(heightOver(phase, { side: "right", long: REACHES }), phase < STANCE_SHARE - 0.5 ? heightOver(phase, { side: "left", long: REACHES }) : Infinity);
    return { phase, height, highest };
  });
  const partOf = (wave: (angle: number) => number): number => samples.reduce((sum, { phase, height }) => sum + height * wave(phase * 2 * round), 0) / WAVE_SAMPLES;
  const waves = [1, 2, 3].map((times) => ({ times, cos: 2 * partOf((angle) => Math.cos(times * angle)), sin: 2 * partOf((angle) => Math.sin(times * angle)) }));
  const middle = partOf(() => 1);
  const softAt = (phase: number): number => waves.reduce((sum, { times, cos, sin }) => sum + cos * Math.cos(times * phase * 2 * round) + sin * Math.sin(times * phase * 2 * round), middle);
  const lowered = Math.max(0, ...samples.map(({ phase, highest }) => softAt(phase) - highest));
  const hipsAt = (phase: number): Hips => {
    const { at, turn } = swayed(phase);
    return { at: at.setY(softAt(phase) - lowered), turn };
  };
  const jointAt = (own: number, side: Side): Vector3 => {
    const { at, turn } = hipsAt(ownPhase(own, side));
    return hipJoint(side, turn).add(at);
  };
  const swinging = (own: number, side: Side): Foot => {
    const wide = 1 - STANCE_SHARE;
    const share = (own - STANCE_SHARE) / wide;
    const bendAt = (phase: number): Bend => bendTo(jointAt(phase, side), standing(phase, side).ankle);
    const [before, leaves, lands, after] = [bendAt(STANCE_SHARE - JUST), bendAt(STANCE_SHARE), bendAt(0), bendAt(JUST)];
    const pace = (from: number, to: number): number => ((to - from) / JUST) * wide;
    const { mostAt, most } = SWINGING_KNEE;
    const top: Rate = [lerp(leaves.knee, Math.max(most, leaves.knee), amount), 0];
    const knee = share < mostAt ? hermite([leaves.knee, pace(before.knee, leaves.knee) * mostAt], top, share / mostAt) : hermite(top, [lands.knee, pace(lands.knee, after.knee) * (1 - mostAt)], (share - mostAt) / (1 - mostAt));
    const thigh = hermite([leaves.thigh, 0], [lands.thigh, pace(lands.thigh, after.thigh)], share);
    const [from, to] = [standing(STANCE_SHARE, side), standing(0, side)];
    const joint = jointAt(own, side);
    const ankle = new Vector3(from.ankle.x, joint.y - LEG.thigh * Math.cos(thigh) - LEG.shin * Math.cos(thigh - knee), joint.z - LEG.thigh * Math.sin(thigh) - LEG.shin * Math.sin(thigh - knee));
    const turn = from.turn.clone().slerp(to.turn, smoothstep(share, 0, FOOT_LEVEL_AT));
    ankle.y += CLEARS * amount * Math.sin(share ** 2 * Math.PI);
    return { ankle, turn, toes: (from.toes ?? 0) * (1 - smoothstep(share, 0, TOES_STRAIGHT_AT)) };
  };
  return { share: amount, hipsAt, footAt: (phase, side) => (phase < STANCE_SHARE ? standing(phase, side) : swinging(phase, side)) };
}

export const footOfStep = (phase: number, { cycle, side }: Readonly<{ cycle: number; side: Side }>): Foot => gaitOf(cycle).footAt(phase, side);
export const feetOf = (gait: Gait, phase: number): Readonly<Record<Side, Foot>> => Object.fromEntries(SIDES.map((side) => [side, gait.footAt(side === "right" ? phase : (phase + 0.5) % 1, side)])) as Record<Side, Foot>;
