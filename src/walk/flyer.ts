import { HAWK } from "../motion/limits";
import type { WalkerPosition } from "./walker";

export type FlyInput = Readonly<{ forward: number; right: number; up: number; heading: number; pitch: number; isRunning: boolean; seconds: number }>;
export type Flight = Readonly<{ position: WalkerPosition; isFlying: boolean }>;

export type FlownWorld = Readonly<{ groundAt: (x: number, z: number, fromY: number) => number; topAt: (x: number, z: number, feet: number) => number; reach?: number }>;

const BODY_REACH = 0.45;
const CORNER = Math.SQRT1_2;
const AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [CORNER, CORNER], [-CORNER, CORNER], [CORNER, -CORNER], [-CORNER, -CORNER]] as const;
const STEEPEST = Math.PI / 2 - 0.001;

export const clampPitch = (pitch: number): number => Math.min(STEEPEST, Math.max(-STEEPEST, pitch));

export function stepFlyer(position: WalkerPosition, { forward, right, up, heading, pitch, isRunning, seconds }: FlyInput, groundAt: (x: number, z: number, fromY: number) => number): Flight {
  const reach = ((isRunning ? HAWK.fastSpeed : HAWK.speed) * seconds) / Math.max(1, Math.hypot(forward, right, up));
  const level = forward * Math.cos(pitch);
  const x = position.x + (-Math.sin(heading) * level + Math.cos(heading) * right) * reach;
  const z = position.z + (-Math.cos(heading) * level - Math.sin(heading) * right) * reach;
  const y = position.y + (forward * Math.sin(pitch) + up) * reach;
  const ground = groundAt(x, z, position.y);
  const isComingDown = y < position.y;
  if (y > ground) return { position: { x, y, z }, isFlying: true };
  return { position: { x, y: ground, z }, isFlying: !isComingDown };
}

export const stepFlyerOutside = (from: WalkerPosition, input: FlyInput, world: FlownWorld): Flight => keepOutside(from, stepFlyer(from, input, world.groundAt), world);

export function keepOutside(from: WalkerPosition, flight: Flight, { topAt, reach = BODY_REACH }: FlownWorld): Flight {
  if (from.y < topAt(from.x, from.z, from.y)) return flight;
  const topAround = (x: number, z: number, feet: number): number => Math.max(...AROUND.map(([besideX, besideZ]) => topAt(x + besideX * reach, z + besideZ * reach, feet)));
  const topFor = from.y < topAround(from.x, from.z, from.y) ? topAt : topAround;
  const isBuried = ({ x, y, z }: WalkerPosition): boolean => y < topFor(x, z, y);
  const { position } = flight;
  if (!isBuried(position)) return flight;
  const roof = topFor(position.x, position.z, position.y);
  if (from.y >= roof) return { position: { ...position, y: roof }, isFlying: true };
  const alongWall = [{ ...position, y: from.y }, { ...position, x: from.x }, { ...position, z: from.z }, { ...position, x: from.x, z: from.z }].find((spot) => !isBuried(spot));
  return { position: alongWall ?? from, isFlying: true };
}
