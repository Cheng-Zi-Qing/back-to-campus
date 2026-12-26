import type { CampusBody, Footing, Spot } from "../physics/campusBody";
import { stepFlyerOutside } from "./flyer";
import { stepWalker } from "./walker";
import type { WalkWorld } from "./walker";

export type TravelInput = Readonly<{ forward: number; right: number; up: number; heading: number; pitch: number; isRunning: boolean; seconds: number }>;
export type Travel = Readonly<{
  spot: () => Spot;
  footing: () => Footing | undefined;
  goTo: (place: Readonly<{ x: number; z: number }>) => void;
  embody: (body: CampusBody) => void;
  step: (input: TravelInput) => Spot;
}>;

export const HOLD_TO_FLY_SECONDS = 0.35;
const FROM_ABOVE = 0.5;

const NO_BUILDINGS = (): number => Number.NEGATIVE_INFINITY;

export function createTravel(world: WalkWorld, topAt: (x: number, z: number, feet: number) => number = NO_BUILDINGS): Travel {
  let spot: Spot = { x: 0, y: 0, z: 0 };
  let body: CampusBody | undefined;
  let isFlying = false;
  let heldUp = 0;

  const standAt = (place: Spot): Spot => (body === undefined ? place : body.place({ ...place, y: body.surfaceBelow(place) }));

  function fly(input: TravelInput): Spot {
    const flight = stepFlyerOutside(spot, input, { groundAt: world.surfaceAt, topAt });
    const hasLanded = !flight.isFlying && body !== undefined;
    isFlying = flight.isFlying;
    return hasLanded ? standAt({ ...flight.position, y: flight.position.y + FROM_ABOVE }) : flight.position;
  }

  function onFoot(input: TravelInput): Spot {
    if (body === undefined) return stepWalker(spot, input, world);
    return body.step({ ...input, isJumping: input.up > 0 && heldUp === 0 });
  }

  return {
    spot: () => spot,
    footing: () => (isFlying ? undefined : body?.footing()),
    goTo: ({ x, z }) => {
      [isFlying, heldUp] = [false, 0];
      spot = standAt({ x, y: body === undefined ? world.surfaceAt(x, z, Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY, z });
    },
    embody: (arrived) => {
      body = arrived;
      if (!isFlying) spot = standAt({ ...spot, y: spot.y + FROM_ABOVE });
    },
    step: (input) => {
      const takesOff = input.up > 0 && (body === undefined || heldUp >= HOLD_TO_FLY_SECONDS);
      spot = isFlying || takesOff ? fly(input) : onFoot(input);
      heldUp = input.up > 0 ? heldUp + input.seconds : 0;
      return spot;
    },
  };
}
