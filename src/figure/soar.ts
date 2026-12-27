import { MathUtils } from "three";
import type { Velocity } from "../motion/hawk";

export type Wings = Readonly<{ shoulder: number; elbow: number; wrist: number; sweep: number; tuck: number }>;
export type Soaring = Readonly<{ wings: Wings; pitch: number; bank: number; press: number; hanging: number; bob: number }>;
type Flown = Readonly<{ velocity: Velocity; thrust: Velocity }>;

const { clamp, damp, lerp, smoothstep } = MathUtils;
export const WING_REACH = { spread: 1.45, folded: 0.7 } as const;
export const tuckIn = (room: number): number => 1 - smoothstep(room, WING_REACH.folded, WING_REACH.spread);
const GRAVITY = 9.81;
const EFFORT = { glidesFrom: 11, perClimb: 0.16, perPush: 0.05, needsPush: 9 } as const;
const BEATS = { gliding: 1.1, hovering: 1.9 } as const;
const LIFT = { rest: 0.1, shoulder: 0.62, elbow: 0.34, wrist: 0.5, elbowLate: 0.09, wristLate: 0.19 } as const;
const FAST = { from: 14, to: 42 } as const;
const HOVER_PITCH = 0.78;
const STEEPEST = 1.15;
const MOST_BANK = 1.05;
const EASE = { effort: 5, pitch: 4.5, bank: 5, tuck: 9 } as const;
const BOB = 0.018;

export function effortOf({ velocity, thrust }: Flown): number {
  const level = Math.hypot(velocity.x, velocity.z);
  const push = Math.max(0, Math.hypot(thrust.x, thrust.z) - EFFORT.needsPush);
  return clamp(1 - level / EFFORT.glidesFrom, 0, 1) + clamp(velocity.y * EFFORT.perClimb + push * EFFORT.perPush, 0, 1) * clamp(level / EFFORT.glidesFrom, 0, 1);
}

export function wingsOf({ beat, effort, speed }: Readonly<{ beat: number; effort: number; speed: number }>): Omit<Wings, "tuck"> {
  const lifted = (late: number): number => Math.cos((beat - late) * Math.PI * 2);
  return {
    shoulder: LIFT.rest + LIFT.shoulder * effort * lifted(0), elbow: LIFT.elbow * effort * lifted(LIFT.elbowLate) - 0.04, wrist: LIFT.wrist * effort * lifted(LIFT.wristLate) - 0.03,
    sweep: smoothstep(speed, FAST.from, FAST.to) + 0.35 * effort * Math.max(0, -Math.sin(beat * Math.PI * 2)),
  };
}

export function createSoaring(): (flown: Flown & Readonly<{ heading: number; seconds: number; room?: number }>) => Soaring {
  let [beat, effort, pitch, bank, tuck] = [0, 1, HOVER_PITCH, 0, 0];
  return ({ velocity, thrust, heading, seconds, room = Number.POSITIVE_INFINITY }) => {
    const level = Math.hypot(velocity.x, velocity.z);
    effort = damp(effort, effortOf({ velocity, thrust }), EASE.effort, seconds);
    beat = (beat + lerp(BEATS.gliding, BEATS.hovering, clamp(effort, 0, 1)) * seconds) % 1;
    tuck = damp(tuck, tuckIn(room), EASE.tuck, seconds);
    const flat = smoothstep(level, 1, 8);
    pitch = damp(pitch, lerp(HOVER_PITCH, clamp(Math.atan2(velocity.y, Math.max(level, 0.1)), -STEEPEST, STEEPEST), flat), EASE.pitch, seconds);
    const aside = thrust.x * Math.cos(heading) - thrust.z * Math.sin(heading);
    bank = damp(bank, clamp(-Math.atan2(aside, GRAVITY), -MOST_BANK, MOST_BANK), EASE.bank, seconds);
    const goingDown = Math.max(0, Math.sin(beat * Math.PI * 2));
    return { wings: { ...wingsOf({ beat, effort: effort * (1 - 0.5 * tuck), speed: Math.hypot(velocity.x, velocity.y, velocity.z) }), tuck }, pitch, bank, press: 0.12 + 1.1 * Math.min(1, effort) * goingDown, hanging: 1 - flat, bob: -BOB * effort * Math.cos(beat * Math.PI * 2) };
  };
}
