import { rideOn } from "./board";
import { HOVERING, thrustOn } from "./hawk";
import type { Velocity } from "./hawk";
import { BOARD, CHANGE, FOOT, FOOT_BRAKE, GRAVITY, HAWK, TURN } from "./limits";
import { isLeaping, nextWay } from "./ways";
import type { Contact, Intent, Way } from "./ways";

export type Movement = Readonly<{ way: Way; since: number; velocity: Velocity; kick: number; hasBoard: boolean; thrust: Velocity }>;
export const RESTING: Movement = { way: "foot", since: 0, velocity: HOVERING, kick: 0, hasBoard: false, thrust: HOVERING };
export const UNTOUCHED: Contact = { isGrounded: false, airborneFor: 0, rise: 0, depth: 0, isOnGrass: false, isOverWater: false, bump: 0, isAgainstWall: false, isOnStairs: false, landedAt: 0 };

export const levelSpeed = ({ x, z }: Pick<Velocity, "x" | "z">): number => Math.hypot(x, z);
export const slopeShare = (rise: number): number => Math.max(FOOT.slowestShare, 1 - (rise > 0 ? rise * FOOT.uphillCost : -rise * FOOT.downhillCare));

export function nextMotion(before: Movement, intent: Intent, contact: Contact, seconds: number): Movement {
  const speed = levelSpeed(before.velocity);
  const way = nextWay({ way: before.way, since: before.since, speed, up: before.velocity.y, hasBoard: before.hasBoard }, intent, contact);
  const since = way === before.way ? before.since + seconds : 0;
  if (way === "hawk") return { ...soarOn(before, intent, { contact, seconds }), since };
  const y = isLeaping(before.way, intent, contact) && way === "air" ? FOOT.jump : Math.max(-FOOT.fastestFall, before.velocity.y - GRAVITY * seconds);
  const hasBoard = way === "board" || (way === "air" && (before.way === "hawk" ? speed > CHANGE.landsRollingFrom : before.hasBoard));
  const { kick, ...level } = way === "board" ? roll(before, intent, { contact, seconds }) : { ...(hasBoard ? before.velocity : walk(before.velocity, intent, { contact, seconds })), kick: 0 };
  return { way, since, velocity: { x: level.x, y, z: level.z }, kick, hasBoard, thrust: HOVERING };
}

type Moment = Readonly<{ contact: Contact; seconds: number }>;

function soarOn(before: Movement, intent: Intent, { contact, seconds }: Moment): Omit<Movement, "since"> {
  const { velocity } = before;
  const from = before.way === "hawk" ? velocity : { ...velocity, y: Math.max(velocity.y, HAWK.lift) };
  const skims = contact.isGrounded && levelSpeed(velocity) > CHANGE.landsAtMost;
  return { way: "hawk", ...thrustOn(from, { ...intent, isRunning: intent.isFast && !skims, seconds }), kick: 0, hasBoard: false };
}

function roll({ velocity: { x, z }, kick }: Movement, intent: Intent, { contact: { rise, isGrounded, isOnGrass }, seconds }: Moment): Readonly<{ x: number; z: number; kick: number }> {
  return rideOn({ x, z, kick }, steerBoard({ x, z }, intent), { rise, seconds, isGrounded, isOnGrass });
}

export function steerBoard(velocity: Pick<Velocity, "x" | "z">, { forward, right, heading, isFast }: Intent): Readonly<{ heading: number; push: number }> {
  const speed = levelSpeed(velocity);
  const isSteering = forward > 0 || right !== 0;
  const course = speed > CHANGE.standsBelow ? Math.atan2(-velocity.x, -velocity.z) : heading;
  const wanted = isSteering ? heading - right * BOARD.carve : course;
  const off = Math.abs(Math.atan2(Math.sin(wanted - course), Math.cos(wanted - course)));
  if (forward < 0) return { heading: wanted, push: forward };
  if (!isFast) return { heading: wanted, push: forward > 0 ? -FOOT_BRAKE.toWalkOn : -FOOT_BRAKE.letGo };
  if (!isSteering) return { heading: wanted, push: -FOOT_BRAKE.rollingOut };
  if (off > TURN.braked && speed > TURN.brakedFrom) return { heading: wanted, push: -FOOT_BRAKE.intoTurn };
  return { heading: wanted, push: off > TURN.withoutKick && speed > TURN.kicksBelow ? 0 : forward };
}

function walk({ x, z }: Velocity, { forward, right, heading }: Intent, { contact: { rise, depth, isGrounded }, seconds }: Moment): Readonly<{ x: number; z: number }> {
  const reach = Math.max(1, Math.hypot(forward, right));
  const pace = FOOT.walk * slopeShare(rise) * (1 - Math.min(1, depth) * (1 - FOOT.wadingShare));
  const [aimX, aimZ] = [((-Math.sin(heading) * forward + Math.cos(heading) * right) / reach) * pace, ((-Math.cos(heading) * forward - Math.sin(heading) * right) / reach) * pace];
  const isStopping = (forward === 0 && right === 0) || Math.hypot(x, z) > pace;
  const change = Math.hypot(aimX - x, aimZ - z);
  const most = (isGrounded ? (isStopping ? FOOT.stop : FOOT.start) : FOOT.air) * seconds;
  const share = change <= most ? 1 : most / change;
  return { x: x + (aimX - x) * share, z: z + (aimZ - z) * share };
}
