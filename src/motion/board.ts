import { BOARD } from "./limits";

export type Ride = Readonly<{ x: number; z: number; kick: number }>;
type Steer = Readonly<{ heading: number; push: number }>;
type Ground = Readonly<{ rise: number; seconds: number; isGrounded: boolean; isOnGrass?: boolean }>;

const STANDS_STILL = 0.05;

export const isKicking = ({ kick }: Pick<Ride, "kick">): boolean => kick > 0 && kick < BOARD.kickShare;

export function rideOn({ x, z, kick }: Ride, { heading, push }: Steer, { rise, seconds, isGrounded, isOnGrass = false }: Ground): Ride {
  if (!isGrounded) return { x, z, kick: 0 };
  const speed = Math.hypot(x, z);
  const ahead = { x: -Math.sin(heading), z: -Math.cos(heading) };
  const isPushing = push > 0 && speed < BOARD.fastestKick;
  const nextKick = isPushing || kick > 0 ? (kick + seconds / BOARD.kickSeconds) % 1 : 0;
  const stroke = isPushing && isKicking({ kick: nextKick }) ? BOARD.kickPush * push * Math.sin((nextKick / BOARD.kickShare) * Math.PI) : 0;
  const slope = -BOARD.gravity * (rise / Math.hypot(1, rise));
  const held = (isOnGrass ? BOARD.onGrass : BOARD.rolling) + (BOARD.air + (isOnGrass ? BOARD.grassDrag : 0)) * speed * speed + (push < 0 ? BOARD.brake * -push : 0);
  const pulled = speed + (stroke + (speed > STANDS_STILL ? slope : Math.max(0, slope))) * seconds;
  const next = Math.min(Math.max(BOARD.fastest, speed), Math.max(0, pulled - held * seconds));
  const kickHeld = push > 0 ? nextKick : nextKick < kick ? 0 : nextKick;
  if (next < STANDS_STILL && stroke === 0 && slope <= BOARD.rolling) return { x: 0, z: 0, kick: kickHeld };
  const way = speed > STANDS_STILL ? turned({ x: x / speed, z: z / speed }, ahead, Math.min(BOARD.turnRate, BOARD.grip / speed) * seconds) : ahead;
  return { x: way.x * next, z: way.z * next, kick: kickHeld };
}

function turned(from: Readonly<{ x: number; z: number }>, to: Readonly<{ x: number; z: number }>, most: number): Readonly<{ x: number; z: number }> {
  const angle = Math.atan2(from.x * to.z - from.z * to.x, from.x * to.x + from.z * to.z);
  const turn = Math.min(most, Math.max(-most, angle));
  return { x: from.x * Math.cos(turn) - from.z * Math.sin(turn), z: from.x * Math.sin(turn) + from.z * Math.cos(turn) };
}
