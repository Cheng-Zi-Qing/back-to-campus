import { CHANGE } from "./limits";

export const WAYS = ["foot", "board", "air", "hawk", "water"] as const;
export type Way = (typeof WAYS)[number];
export type Intent = Readonly<{ forward: number; right: number; up: number; heading: number; pitch: number; isFast: boolean; isJumping: boolean; transforms: boolean }>;
export type Contact = Readonly<{ isGrounded: boolean; airborneFor: number; rise: number; depth: number; isOnGrass: boolean; isOverWater: boolean; bump: number; isAgainstWall: boolean; isOnStairs: boolean; landedAt: number }>;
export type Carried = Readonly<{ way: Way; since: number; speed: number; up: number; hasBoard: boolean }>;

export const MAY_FOLLOW: Readonly<Record<Way, readonly Way[]>> = {
  foot: ["board", "air", "hawk", "water"],
  board: ["foot", "air", "hawk", "water"],
  air: ["foot", "board", "hawk", "water"],
  hawk: ["foot", "board", "air"],
  water: ["foot", "air", "hawk"],
};

export function nextWay(carried: Carried, intent: Intent, contact: Contact): Way {
  const { way } = carried;
  if (intent.transforms) return way === "hawk" ? "air" : "hawk";
  if (way === "hawk") return wayFromFlight(carried, contact);
  if (contact.depth > (way === "water" ? CHANGE.wadesBelow : CHANGE.floatsFrom)) return "water";
  if (isLeaping(way, intent, contact) || contact.airborneFor >= CHANGE.airborneAfter) return "air";
  if (way === "air") return contact.isGrounded ? wayAfterFall(carried, contact) : "air";
  if (way === "board") return mustGetOff(carried, intent, contact) ? "foot" : "board";
  return canGetOn(carried, intent, contact) ? "board" : "foot";
}

export const isLeaping = (from: Way, { isJumping }: Intent, { isGrounded, airborneFor }: Contact): boolean => isJumping && from !== "air" && from !== "hawk" && (isGrounded || airborneFor < CHANGE.airborneAfter);

function wayFromFlight({ since, speed, up }: Carried, { isGrounded, isOverWater }: Contact): Way {
  if (since < CHANGE.settledAfter || up > 0 || isOverWater) return "hawk";
  if (!isGrounded || speed > CHANGE.landsAtMost) return "hawk";
  return speed > CHANGE.landsRollingFrom ? "board" : "foot";
}

const wayAfterFall = ({ hasBoard }: Carried, { landedAt, depth }: Contact): Way => (hasBoard && landedAt <= CHANGE.landingThrowsOff && depth <= CHANGE.boardFloods ? "board" : "foot");

function mustGetOff({ since, speed }: Carried, { isFast, forward }: Intent, { depth, bump, isOnStairs, isAgainstWall, rise }: Contact): boolean {
  if (depth > CHANGE.boardFloods || bump > CHANGE.bumpThrowsOff || isOnStairs) return true;
  if (since < CHANGE.settledAfter) return false;
  if (!isFast) return speed < CHANGE.stepsOffBelow;
  if (forward <= 0) return speed < CHANGE.standsBelow;
  return (isAgainstWall && speed < CHANGE.stepsOffBelow) || (rise > CHANGE.tooSteepToKick && speed < CHANGE.asSlowAsWalking);
}

const canGetOn = ({ since, way }: Carried, { isFast, forward }: Intent, { depth, rise, isGrounded, isAgainstWall, isOnStairs }: Contact): boolean =>
  way === "foot" && isFast && forward > 0 && isGrounded && since >= CHANGE.settledAfter && depth <= CHANGE.boardFloods && rise <= CHANGE.tooSteepToGetOn && !isAgainstWall && !isOnStairs;
