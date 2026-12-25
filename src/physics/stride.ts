import type { BodyInput } from "./campusBody";

export type Stride = Readonly<{ x: number; z: number; up: number; isGrounded: boolean; rise: number }>;
type Conditions = Readonly<{ seconds: number; depth: number }>;

export const PACE = { walk: 1.9, run: 6.5, start: 9, stop: 12, air: 2.5, jump: 2.95, gravity: 9.81, fastestFall: 40 } as const;
const UPHILL_COST = 0.6;
const DOWNHILL_CARE = 0.45;
const SLOWEST_SHARE = 0.35;
const WADING_SHARE = 0.3;
export const STILL: Stride = { x: 0, z: 0, up: 0, isGrounded: false, rise: 0 };

export const slopeShare = (rise: number): number => Math.max(SLOWEST_SHARE, 1 - (rise > 0 ? rise * UPHILL_COST : -rise * DOWNHILL_CARE));

export function nextStride({ x, z, up, isGrounded, rise }: Stride, { forward, right, heading, isRunning, isJumping }: Omit<BodyInput, "seconds">, { seconds, depth }: Conditions): Stride {
  const reach = Math.max(1, Math.hypot(forward, right));
  const pace = (isRunning ? PACE.run : PACE.walk) * slopeShare(rise) * (1 - Math.min(1, depth) * (1 - WADING_SHARE));
  const [aimX, aimZ] = [((-Math.sin(heading) * forward + Math.cos(heading) * right) / reach) * pace, ((-Math.cos(heading) * forward - Math.sin(heading) * right) / reach) * pace];
  const isStopping = forward === 0 && right === 0;
  const change = Math.hypot(aimX - x, aimZ - z);
  const most = (isGrounded ? (isStopping ? PACE.stop : PACE.start) : PACE.air) * seconds;
  const share = change <= most ? 1 : most / change;
  const isLeaping = isJumping && isGrounded;
  const falling = Math.max(-PACE.fastestFall, up - PACE.gravity * seconds);
  return { x: x + (aimX - x) * share, z: z + (aimZ - z) * share, up: isLeaping ? PACE.jump : falling, isGrounded: isGrounded && !isLeaping, rise };
}
