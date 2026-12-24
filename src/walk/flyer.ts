import type { WalkerPosition } from "./walker";

export type FlyInput = Readonly<{ forward: number; right: number; up: number; heading: number; pitch: number; isRunning: boolean; seconds: number }>;
export type Flight = Readonly<{ position: WalkerPosition; isFlying: boolean }>;

const FLY_SPEED = 9;
const FAST_FLY_SPEED = 45;
const STEEPEST = Math.PI / 2 - 0.001;

export const clampPitch = (pitch: number): number => Math.min(STEEPEST, Math.max(-STEEPEST, pitch));

export function stepFlyer(position: WalkerPosition, { forward, right, up, heading, pitch, isRunning, seconds }: FlyInput, groundAt: (x: number, z: number, fromY: number) => number): Flight {
  const reach = ((isRunning ? FAST_FLY_SPEED : FLY_SPEED) * seconds) / Math.max(1, Math.hypot(forward, right, up));
  const level = forward * Math.cos(pitch);
  const x = position.x + (-Math.sin(heading) * level + Math.cos(heading) * right) * reach;
  const z = position.z + (-Math.cos(heading) * level - Math.sin(heading) * right) * reach;
  const y = position.y + (forward * Math.sin(pitch) + up) * reach;
  const ground = groundAt(x, z, position.y);
  const isComingDown = y < position.y;
  if (y > ground) return { position: { x, y, z }, isFlying: true };
  return { position: { x, y: ground, z }, isFlying: !isComingDown };
}
