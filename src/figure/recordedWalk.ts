import { MathUtils, Quaternion, Vector3 } from "three";
import clip from "./clips/walk.json";
import { requirePresent } from "../invariant";
import type { Foot } from "./gait";
import { hipsWithinReach, standOn } from "./poses";
import type { UpperBody } from "./poses";
import type { Pose, Side } from "./skeleton";
import { JOINT } from "./skeleton";

type Step = Readonly<{ moved: number; speed: number; groundUnder: Readonly<Record<Side, number>>; crouch?: number }>;
type Frame = Readonly<{ hips: Vector3; feet: Readonly<Record<Side, Foot>>; upper: UpperBody }>;

const { clamp } = MathUtils;
const UPPER = ["hips", "spine", "chest", "neck", "head", "leftArm", "leftForearm", "leftHand", "rightArm", "rightForearm", "rightHand"] as const satisfies readonly (keyof UpperBody)[];
const TURNS_FROM = 11;
const OWN_SPEED = clip.meters / clip.seconds;
const STRIDE = { least: 0.45, most: 1.13 } as const;
const EASED_OVER = 3;
const FINENESS = 50;
const FEET_WIDER = { left: -0.015, right: 0.015 } as const;

function frameOf(numbers: readonly number[]): Frame {
  const at = (slot: number): number => requirePresent(numbers[slot], "number of a recorded pose") / clip.rounding;
  const place = (slot: number): Vector3 => new Vector3(at(slot), at(slot + 1), at(slot + 2));
  const turn = (index: number): Quaternion => new Quaternion(...([0, 1, 2, 3] as const).map((part) => at(TURNS_FROM + index * 4 + part)) as [number, number, number, number]).normalize();
  const ankle = (side: Side, slot: number): Vector3 => place(slot).setX(at(slot) + FEET_WIDER[side]);
  return {
    hips: place(0), upper: Object.fromEntries(UPPER.map((bone, index) => [bone, turn(index)])) as UpperBody,
    feet: { left: { ankle: ankle("left", 3), turn: turn(UPPER.length), toes: at(9) }, right: { ankle: ankle("right", 6), turn: turn(UPPER.length + 1), toes: at(10) } },
  };
}

type Four<Kind> = readonly [before: Kind, from: Kind, to: Kind, after: Kind];
const curved = ([before, from, to, after]: Four<number>, share: number): number =>
  from + 0.5 * share * (to - before + share * (2 * before - 5 * from + 4 * to - after + share * (3 * (from - to) + after - before)));
const placeBetween = (places: Four<Vector3>, share: number): Vector3 => new Vector3(...(["x", "y", "z"] as const).map((axis) => curved(places.map((place) => place[axis]) as unknown as Four<number>, share)));
const footBetween = (feet: Four<Foot>, share: number): Foot => {
  const [, from, to] = feet;
  return { ankle: placeBetween(feet.map(({ ankle }) => ankle) as unknown as Four<Vector3>, share), turn: from.turn.clone().slerp(to.turn, share), toes: MathUtils.lerp(from.toes ?? 0, to.toes ?? 0, share) };
};

export type RecordedWalk = ((step: Step) => Pose) & Readonly<{ along: () => number }>;

export function createRecordedWalk(): RecordedWalk {
  const frames = clip.frames.map(frameOf);
  const frameAt = (index: number): Frame => requirePresent(frames[((index % frames.length) + frames.length) % frames.length], "recorded pose");
  const sunkBy = new Map<number, readonly number[]>();
  let along = 0;

  const stretched = ({ hips, feet, upper }: Frame, stride: number): Frame => {
    const longer = ({ ankle, ...foot }: Foot): Foot => ({ ...foot, ankle: new Vector3(ankle.x, JOINT.ankle + (ankle.y - JOINT.ankle) * Math.min(1, stride), ankle.z * stride) });
    return { hips, upper, feet: { left: longer(feet.left), right: longer(feet.right) } };
  };

  function sinksAt(stride: number): readonly number[] {
    const known = sunkBy.get(stride);
    if (known !== undefined) return known;
    const over = frames.map((frame) => {
      const { hips, feet, upper } = stretched(frame, stride);
      return hips.y - hipsWithinReach({ hips, feet, hipsTurn: upper.hips });
    });
    const near = Array.from({ length: EASED_OVER * 2 + 1 }, (_, index) => index - EASED_OVER);
    const around = (values: readonly number[], index: number): readonly number[] => near.map((off) => values[(index + off + values.length) % values.length] ?? 0);
    const bells = near.map((off) => 1 + Math.cos((off / (EASED_OVER + 1)) * Math.PI));
    const weights = bells.map((bell) => bell / bells.reduce((sum, value) => sum + value, 0));
    const widest = over.map((_, index) => Math.max(...around(over, index)));
    const soft = widest.map((_, index) => around(widest, index).reduce((sum, value, slot) => sum + value * (weights[slot] ?? 0), 0));
    sunkBy.set(stride, soft);
    return soft;
  }

  const step = ({ moved, speed, groundUnder, crouch = 0 }: Step): Pose => {
    const stride = Math.round(clamp(Math.sqrt(speed / OWN_SPEED), STRIDE.least, STRIDE.most) * FINENESS) / FINENESS;
    along = (along + (moved / (clip.meters * stride)) * frames.length) % frames.length;
    const [index, share] = [Math.floor(along), along % 1];
    const four = [-1, 0, 1, 2].map((off) => stretched(frameAt(index + off), stride)) as unknown as Four<Frame>;
    const [, from, to] = four;
    const sinks = sinksAt(stride);
    const sunk = curved([-1, 0, 1, 2].map((off) => sinks[(index + off + sinks.length) % sinks.length] ?? 0) as unknown as Four<number>, share);
    const footAt = (side: Side): Foot => footBetween(four.map(({ feet }) => feet[side]) as unknown as Four<Foot>, share);
    const feet = { left: footAt("left"), right: footAt("right") };
    for (const side of ["left", "right"] as const) feet[side].ankle.y += groundUnder[side];
    const hips = placeBetween(four.map((frame) => frame.hips) as unknown as Four<Vector3>, share);
    hips.y += Math.min(groundUnder.left, groundUnder.right) - crouch - sunk;
    const upper = Object.fromEntries(UPPER.map((bone) => [bone, from.upper[bone].clone().slerp(to.upper[bone], share)])) as UpperBody;
    return standOn({ hips, feet, upper });
  };
  return Object.assign(step, { along: () => along });
}
