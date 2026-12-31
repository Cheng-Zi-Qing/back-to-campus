import { MathUtils, Quaternion, Vector3 } from "three";
import { BOARD, GRAVITY } from "../motion/limits";
import type { Motion } from "../walk/travel";
import { groundNear, seatBoard } from "./boardSeat";
import type { BoardSeat } from "./boardSeat";
import { boardRollOf, cycleMeters, poseFlying, poseLeaping, poseRiding, poseStanding, poseWalking, PUSHES_AT, turnBy } from "./poses";
import { createRecordedWalk } from "./recordedWalk";
import { blendPoses } from "./skeleton";
import type { Pose } from "./skeleton";
import { WHEELS_AT } from "./skateboard";
import { clothIn } from "./swungCloth";
import type { Swing } from "./swungCloth";

type Place = Readonly<{ x: number; y: number; z: number }>;
export type Moment = Readonly<{ motion: Motion; spot: Place; heading: number; seconds: number; room?: number }>;
export type GroundUnder = (x: number, z: number, fromY: number) => number;
export type Stance = Readonly<{ pose: Pose; place: Vector3; turn: Quaternion; riding: number; flying: number; deckRoll: number; wheelRoll: number; swing: Swing }>;
type Shares = Readonly<{ walk: number; ride: number; fly: number; leap: number; sideways: number }>;

const { clamp, damp, lerp, smoothstep } = MathUtils;
const EASE = { share: 9, sideways: 7, turn: 11, lean: 7, tilt: 5, stairs: 13 } as const;
const MOVES = 0.25;
const MOST_LEAN = 0.52;
const STEP_ABSORBED = { from: 0.05, to: 0.8 } as const;
const SPRING = { stiff: 120, damped: 15, perSpeed: 0.55, deepest: 0.3 } as const;
const LEAPS_AFTER = 0.12;
const LEFT_THE_KICK = 0.98;
const STARTS_SOFTLY = 1.8;
const CLOTH_FOLLOWS = 25;
const PIVOT = new Vector3(0, 1.05, 0);
const HALF_STANCE = 0.09;
const FASTEST_FLIGHT = 45;
const BOARD_IS_WHOLE = 0.6;

type Eased = Readonly<{ at: number; pace: number }>;
export function easedToward({ at, pace }: Eased, wanted: number, { quick, seconds }: Readonly<{ quick: number; seconds: number }>): Eased {
  const [off, left] = [at - wanted, Math.exp(-quick * seconds)];
  const pull = pace + quick * off;
  return { at: wanted + (off + pull * seconds) * left, pace: (pace - quick * pull * seconds) * left };
}

type Placed = Pick<Stance, "place" | "turn" | "wheelRoll">;
export const wheelsOf = ({ place, turn, wheelRoll }: Placed): Vector3[] =>
  WHEELS_AT.map(([x, z]) => new Vector3(x, 0, z).applyQuaternion(turnBy(0, 0, wheelRoll)).applyQuaternion(turn).add(place));

const sunkWheels = (placed: Placed, groundAt: (x: number, z: number) => number): number => Math.max(0, ...wheelsOf(placed).map(({ x, y, z }) => groundAt(x, z) - y));

export type Walk = "recorded" | "computed";

export function createMovement(groundUnder: GroundUnder, walk: Walk = "computed"): (moment: Moment) => Stance {
  const recorded = createRecordedWalk();
  let shares: Shares = { walk: 0, ride: 0, fly: 0, leap: 0, sideways: 1 };
  let paces: Shares = { walk: 0, ride: 0, fly: 0, leap: 0, sideways: 0 };
  let [phase, clock, facing, inAir, absorbed, low, sinking, lean, kick] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  let clothLow: Eased = { at: 0, pace: 0 };
  let before: Place | undefined;
  let seat: BoardSeat | undefined;
  let velocity = new Vector3();
  let tilt = new Quaternion();

  function settleOn({ motion, spot, seconds }: Moment): void {
    const rise = before === undefined ? 0 : spot.y - before.y;
    const isStep = motion.isGrounded && Math.abs(rise) > STEP_ABSORBED.from && Math.abs(rise) < STEP_ABSORBED.to;
    absorbed = damp(absorbed - (isStep ? rise : 0), 0, EASE.stairs, seconds);
    sinking += (motion.landedAt * SPRING.perSpeed - (low * SPRING.stiff + sinking * SPRING.damped) * seconds);
    low = clamp(low + sinking * seconds, 0, SPRING.deepest);
    clothLow = easedToward(clothLow, low, { quick: CLOTH_FOLLOWS, seconds });
    before = spot;
  }

  function turnToward({ motion, heading, seconds }: Moment): void {
    const { x, z } = motion.velocity;
    const isMoving = Math.hypot(x, z) > MOVES;
    const wanted = motion.way === "hawk" || !isMoving ? (motion.way === "hawk" ? heading : facing) : Math.atan2(-x, -z);
    facing += Math.atan2(Math.sin(wanted - facing), Math.cos(wanted - facing)) * (1 - Math.exp(-EASE.turn * seconds));
  }

  function share({ motion: { way, hasBoard, isGrounded, kick, velocity: { x, z } }, seconds }: Moment): Shares {
    inAir = isGrounded || way === "hawk" ? 0 : inAir + seconds;
    const eased = (name: keyof Shares, wanted: number, pace: number = EASE.share): Eased => easedToward({ at: shares[name], pace: paces[name] }, wanted, { quick: pace * STARTS_SOFTLY, seconds });
    const next = {
      walk: eased("walk", clamp(Math.hypot(x, z) / 0.9, 0, 1)), ride: eased("ride", hasBoard ? 1 : 0), fly: eased("fly", way === "hawk" ? 1 : 0),
      leap: eased("leap", inAir > LEAPS_AFTER ? 1 : 0), sideways: eased("sideways", hasBoard && kick === 0 ? 1 : 0, EASE.sideways),
    };
    const only = (pick: keyof Eased): Shares => ({ walk: next.walk[pick], ride: next.ride[pick], fly: next.fly[pick], leap: next.leap[pick], sideways: next.sideways[pick] });
    paces = only("pace");
    return only("at");
  }

  function leanInto({ motion, seconds }: Moment): void {
    const now = new Vector3(motion.velocity.x, 0, motion.velocity.z);
    const right = new Vector3(Math.cos(facing), 0, -Math.sin(facing));
    const pull = seconds > 0 && motion.isGrounded ? now.clone().sub(velocity).dot(right) / seconds : 0;
    lean = damp(lean, clamp(Math.atan(pull / GRAVITY), -MOST_LEAN, MOST_LEAN), EASE.lean, seconds);
    velocity = now;
    const up = new Vector3(motion.thrust.x, Math.max(motion.thrust.y, GRAVITY * 0.35), motion.thrust.z);
    const local = up.applyQuaternion(turnBy(0, -facing));
    const flown = motion.way === "hawk" ? turnBy(-Math.atan2(-local.z, local.y), 0, -Math.atan2(local.x, local.y)) : new Quaternion();
    tilt = tilt.clone().slerp(flown, 1 - Math.exp(-EASE.tilt * seconds));
  }

  return (moment) => {
    const { motion, spot, seconds } = moment;
    settleOn(moment);
    turnToward(moment);
    shares = share(moment);
    leanInto(moment);
    clock += seconds;
    if (motion.kick > 0 || shares.sideways > LEFT_THE_KICK) kick = motion.kick;
    const speed = Math.hypot(motion.velocity.x, motion.velocity.z);
    const paced = Math.min(speed, 2.4);
    if (motion.way === "foot" && motion.isGrounded) phase = (phase + (speed * seconds) / cycleMeters(paced)) % 1;
    const footing = (side: number): number => {
      const [x, z] = [spot.x + Math.cos(facing) * HALF_STANCE * side, spot.z - Math.sin(facing) * HALF_STANCE * side];
      const under = groundUnder(x, z, spot.y + 0.4) - spot.y;
      return Math.abs(under) > 0.36 ? 0 : under * (motion.way === "foot" && motion.isGrounded ? 1 : 0);
    };
    const level = { left: footing(-1), right: footing(1) };
    seat = shares.ride > 0.002 ? seatBoard(seat, { spot, facing, isGrounded: motion.isGrounded, stepLeft: absorbed, seconds }, groundUnder) : undefined;
    const { pitch, across, height } = seat ?? { pitch: 0, across: 0, height: spot.y };
    const leaning = lean * lerp(0.25, 1, shares.ride);
    const turn = turnBy(0, facing).multiply(turnBy(pitch * shares.ride)).multiply(turnBy(0, 0, -leaning)).multiply(tilt);
    const swung = PIVOT.clone().sub(PIVOT.clone().applyQuaternion(tilt)).applyQuaternion(turnBy(0, facing));
    const place = new Vector3(spot.x, lerp(spot.y + absorbed, height, shares.ride), spot.z).add(swung);
    if (seat !== undefined) place.y += sunkWheels({ place, turn, wheelRoll: leaning + across }, groundNear(groundUnder, spot)) * smoothstep(shares.ride, 0, BOARD_IS_WHOLE);
    const pushing = PUSHES_AT.clone().applyQuaternion(turn).add(place);
    const pushesOn = motion.isGrounded ? groundNear(groundUnder, spot)(pushing.x, pushing.z) - pushing.y : 0;
    const onFoot = blendPoses(poseStanding({ seconds: clock, groundUnder: level, crouch: low }), walk === "recorded" ? recorded({ moved: motion.way === "foot" && motion.isGrounded ? speed * seconds : 0, speed: paced, groundUnder: level, crouch: low }) : poseWalking({ phase, speed: paced, groundUnder: level, crouch: low }), shares.walk);
    const riding = shares.ride > 0.002 ? blendPoses(onFoot, poseRiding({ kick, speed: speed * BOARD.kickSeconds, sideways: shares.sideways, crouch: low, lean, across, pushesOn, seconds: clock }, BOARD.kickShare), shares.ride) : onFoot;
    const leaping = shares.leap > 0.002 ? blendPoses(riding, poseLeaping(motion.velocity.y / 3), shares.leap * (1 - shares.ride)) : riding;
    const legsSwing = 0.1 + 0.32 * clamp(speed / FASTEST_FLIGHT, 0, 1);
    const pose = shares.fly > 0.002 ? blendPoses(leaping, poseFlying({ seconds: clock, swing: legsSwing, sideSwing: 0 }), shares.fly) : leaping;
    const leaped = shares.leap * (1 - shares.ride);
    const inRest = (1 - leaped) * (1 - shares.fly);
    const [footed, ridden] = [(1 - shares.ride) * inRest, shares.ride * inRest];
    const cloth: Swing = [
      ...(walk === "recorded" ? clothIn({ share: footed * shares.walk, walk: { along: recorded.along() } }) : []), ...clothIn({ share: footed * (1 - shares.walk), low: clothLow.at }),
      ...clothIn({ share: ridden * (1 - shares.sideways), kick }), ...clothIn({ share: ridden * shares.sideways, roll: { lean, crouch: clothLow.at } }), ...clothIn({ share: leaped * (1 - shares.fly), leap: motion.velocity.y / 3 }),
    ];
    return { swing: cloth, pose, place, turn, riding: shares.ride, flying: shares.fly, deckRoll: boardRollOf(lean) + across, wheelRoll: leaning + across };
  };
}
