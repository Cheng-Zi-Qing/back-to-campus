export type WalkerPosition = Readonly<{ x: number; y: number; z: number }>;
export type WalkInput = Readonly<{ forward: number; right: number; heading: number; isRunning: boolean; seconds: number }>;
export type WalkWorld = Readonly<{ surfaceAt: (x: number, z: number, fromY: number) => number; isBlocked: (x: number, z: number, fromY: number) => boolean }>;

const WALK_SPEED = 3.2;
const RUN_SPEED = 13;

export function stepWalker(position: WalkerPosition, { forward, right, heading, isRunning, seconds }: WalkInput, world: WalkWorld): WalkerPosition {
  const pace = ((isRunning ? RUN_SPEED : WALK_SPEED) * seconds) / Math.max(1, Math.hypot(forward, right));
  const targetX = position.x + (-Math.sin(heading) * forward + Math.cos(heading) * right) * pace;
  const targetZ = position.z + (-Math.cos(heading) * forward - Math.sin(heading) * right) * pace;
  const isTrapped = world.isBlocked(position.x, position.z, position.y);
  const x = !isTrapped && world.isBlocked(targetX, position.z, position.y) ? position.x : targetX;
  const z = !isTrapped && world.isBlocked(x, targetZ, position.y) ? position.z : targetZ;
  return { x, y: world.surfaceAt(x, z, position.y), z };
}
