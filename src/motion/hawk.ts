import { HAWK } from "./limits";

export type Velocity = Readonly<{ x: number; y: number; z: number }>;
type Steer = Readonly<{ forward: number; right: number; up: number; heading: number; pitch: number; isRunning: boolean; seconds: number }>;

export const HOVERING: Velocity = { x: 0, y: 0, z: 0 };

export function thrustOn(velocity: Velocity, { forward, right, up, heading, pitch, isRunning, seconds }: Steer): Readonly<{ velocity: Velocity; thrust: Velocity }> {
  const pace = (isRunning ? HAWK.fastSpeed : HAWK.speed) / Math.max(1, Math.hypot(forward, right, up));
  const level = forward * Math.cos(pitch);
  const aim = { x: (-Math.sin(heading) * level + Math.cos(heading) * right) * pace, y: (forward * Math.sin(pitch) + up) * pace, z: (-Math.cos(heading) * level - Math.sin(heading) * right) * pace };
  const wanted = { x: (aim.x - velocity.x) * HAWK.settle, y: (aim.y - velocity.y) * HAWK.settle, z: (aim.z - velocity.z) * HAWK.settle };
  const share = Math.min(1, (isRunning ? HAWK.boost : HAWK.push) / Math.max(1e-9, Math.hypot(wanted.x, wanted.y, wanted.z)));
  const push = { x: wanted.x * share, y: wanted.y * share, z: wanted.z * share };
  return {
    velocity: { x: velocity.x + push.x * seconds, y: velocity.y + push.y * seconds, z: velocity.z + push.z * seconds },
    thrust: { x: push.x + velocity.x * HAWK.air, y: push.y + velocity.y * HAWK.air + HAWK.gravity, z: push.z + velocity.z * HAWK.air },
  };
}
