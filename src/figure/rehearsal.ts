import { rideOn } from "../motion/board";
import type { Ride } from "../motion/board";
import { HOVERING, thrustOn } from "../motion/hawk";
import type { Velocity } from "../motion/hawk";
import { FOOT, GRAVITY } from "../motion/limits";
import type { Motion } from "../walk/travel";

export const ACTS = ["stand", "stroll", "walk", "skate", "carve", "hover", "fly", "soar", "jump"] as const;
export type Act = (typeof ACTS)[number];
export type Step = Readonly<{ motion: Motion; spot: Readonly<{ x: number; y: number; z: number }>; heading: number }>;

const PACES: Readonly<Partial<Record<Act, number>>> = { stroll: 1.25, walk: FOOT.walk };
const KICKS = { every: 7, during: 3.6 } as const;
const CARVES = { wide: 0.9, pace: 0.8 } as const;
const HANGS = 1.2;
const JUMP = { every: 2.2, speed: FOOT.jump, gravity: GRAVITY } as const;
const STILL = { forward: 0, right: 0, up: 0, heading: 0, pitch: 0 };

export function createRehearsal(): (act: Act, seconds: number) => Step {
  let clock = 0;
  let spot = { x: 0, y: 0, z: 0 };
  let ride: Ride = { x: 0, z: 0, kick: 0 };
  let velocity: Velocity = HOVERING;

  function moveBy(act: Act, seconds: number): Omit<Motion, "landedAt" | "rise"> & Readonly<{ landedAt?: number }> {
    if (act === "skate" || act === "carve") {
      const heading = act === "carve" ? Math.sin(clock * CARVES.pace) * CARVES.wide : 0;
      ride = rideOn(ride, { heading, push: clock % KICKS.every < KICKS.during ? 1 : 0 }, { rise: 0, seconds, isGrounded: true });
      return { way: "board", hasBoard: true, velocity: { x: ride.x, y: 0, z: ride.z }, thrust: HOVERING, isGrounded: true, kick: ride.kick };
    }
    ride = { x: 0, z: 0, kick: 0 };
    if (act === "hover" || act === "fly" || act === "soar") {
      const flown = thrustOn(velocity, { ...STILL, forward: act === "hover" ? 0 : 1, right: act === "soar" ? Math.sin(clock * CARVES.pace) * 0.5 : 0, isRunning: act === "soar", seconds });
      velocity = { ...flown.velocity, y: (HANGS - spot.y) * 2 };
      return { way: "hawk", hasBoard: false, velocity, thrust: flown.thrust, isGrounded: false, kick: 0 };
    }
    velocity = HOVERING;
    if (act !== "jump") return { way: "foot", hasBoard: false, velocity: { x: 0, y: 0, z: -(PACES[act] ?? 0) }, thrust: HOVERING, isGrounded: true, kick: 0 };
    const since = clock % JUMP.every;
    const up = JUMP.speed - JUMP.gravity * since;
    const isUp = since < (2 * JUMP.speed) / JUMP.gravity;
    const hasLanded = !isUp && spot.y > 0;
    return { way: "foot", hasBoard: false, velocity: { x: 0, y: isUp ? up : -spot.y / Math.max(seconds, 1e-3), z: 0 }, thrust: HOVERING, isGrounded: !isUp, kick: 0, landedAt: hasLanded ? JUMP.speed : 0 };
  }

  return (act, seconds) => {
    clock += seconds;
    const moved = moveBy(act, seconds);
    const floats = moved.way === "hawk" || act === "jump";
    spot = { x: spot.x + moved.velocity.x * seconds, y: floats ? Math.max(0, spot.y + moved.velocity.y * seconds) : 0, z: spot.z + moved.velocity.z * seconds };
    return { motion: { landedAt: 0, ...moved }, spot, heading: 0 };
  };
}
