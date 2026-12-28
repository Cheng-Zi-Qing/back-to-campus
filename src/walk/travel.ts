import { HOVERING } from "../motion/hawk";
import type { Velocity } from "../motion/hawk";
import type { Way } from "../motion/ways";
import type { Solid } from "../physics/solids";
import type { CampusBody, Footing, Sees, Spot } from "../physics/campusBody";
import { stepWalker } from "./walker";
import type { WalkWorld } from "./walker";

export type TravelInput = Readonly<{ forward: number; right: number; up: number; heading: number; pitch: number; isRunning: boolean; transforms?: boolean; seconds: number }>;
export type Motion = Readonly<{ way: Way; hasBoard: boolean; velocity: Velocity; thrust: Velocity; isGrounded: boolean; landedAt: number; kick: number }>;
export type Travel = Readonly<{
  spot: () => Spot;
  motion: () => Motion;
  footing: () => Footing | undefined;
  clearShare: (from: Spot, to: Spot, sees?: Sees) => number;
  groundUnder: (x: number, z: number, fromY: number) => number;
  goTo: (place: Readonly<{ x: number; z: number }>) => void;
  embody: (body: CampusBody) => void;
  learn: (solids: readonly Solid[]) => void;
  feelGrass: (isGrassAt: (spot: Spot) => boolean) => void;
  step: (input: TravelInput) => Spot;
}>;

const FROM_ABOVE = 0.5;
const SIGHT_STEP = 0.2;
const SIGHT_MARGIN = 0.2;

const NO_BUILDINGS = (): number => Number.NEGATIVE_INFINITY;

export function createTravel(world: WalkWorld, topAt: (x: number, z: number, feet: number) => number = NO_BUILDINGS): Travel {
  let spot: Spot = { x: 0, y: 0, z: 0 };
  let body: CampusBody | undefined;
  let isGrassAt = (_: Spot): boolean => false;
  let unlearned: readonly Solid[] = [];
  let isUpHeld = false;
  let isHawkAwaited = false;
  let velocity = HOVERING;

  const standAt = (place: Spot): Spot => (body === undefined ? place : body.place({ ...place, y: body.surfaceBelow(place) }));

  function moved({ up, ...input }: TravelInput): Spot {
    if (body === undefined) {
      isHawkAwaited = isHawkAwaited !== (input.transforms ?? false);
      return stepWalker(spot, input, world);
    }
    const transforms = isHawkAwaited || (input.transforms ?? false);
    isHawkAwaited = false;
    return body.step({ ...input, transforms, up, isJumping: up > 0 && !isUpHeld, isOnGrass: isGrassAt(spot) });
  }

  return {
    spot: () => spot,
    motion: () => {
      const footing = body?.footing();
      const { way = "foot", hasBoard = false, thrust = HOVERING, kick = 0 } = body?.movement() ?? {};
      return { way, hasBoard, velocity, thrust, kick, isGrounded: footing?.isGrounded ?? true, landedAt: footing?.landedAt ?? 0 };
    },
    clearShare: (from, to, sees) => {
      const long = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
      const isIndoors = from.y < topAt(from.x, from.z, from.y);
      const steps = Math.ceil(long / SIGHT_STEP);
      const hidden = Array.from({ length: steps }, (_, step) => (step + 1) / steps).find((share) => {
        const [x, y, z] = [from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share, from.z + (to.z - from.z) * share];
        return y < world.surfaceAt(x, z, from.y) + SIGHT_MARGIN || (!isIndoors && y < topAt(x, z, y));
      });
      const open = hidden === undefined ? 1 : Math.max(0, hidden - 1 / steps);
      const beforeSolid = body?.clearShare?.(from, to, sees) ?? 1;
      return Math.min(open, beforeSolid === 1 ? 1 : Math.max(0, beforeSolid - SIGHT_MARGIN / long));
    },
    footing: () => body?.footing(),
    groundUnder: (x, z, fromY) => body?.surfaceUnder({ x, y: fromY, z }) ?? world.surfaceAt(x, z, fromY),
    goTo: ({ x, z }) => {
      [isUpHeld, velocity] = [false, HOVERING];
      spot = standAt({ x, y: body === undefined ? world.surfaceAt(x, z, Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY, z });
    },
    feelGrass: (asked) => { isGrassAt = asked; },
    embody: (arrived) => {
      body = arrived;
      body.learn?.(unlearned);
      unlearned = [];
      spot = standAt({ ...spot, y: spot.y + FROM_ABOVE });
    },
    learn: (solids) => {
      if (body === undefined) unlearned = [...unlearned, ...solids];
      else body.learn?.(solids);
    },
    step: (input) => {
      const before = spot;
      spot = moved(input);
      if (input.seconds > 0) velocity = { x: (spot.x - before.x) / input.seconds, y: (spot.y - before.y) / input.seconds, z: (spot.z - before.z) / input.seconds };
      isUpHeld = input.up > 0;
      return spot;
    },
  };
}
