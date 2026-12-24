const DEGREES_PER_SECOND = 0.16;
const TETHER_DEGREES = 10;
const FULL_TURN = 360;

export const roamingDrift = (seconds: number): number => (seconds * DEGREES_PER_SECOND) / FULL_TURN;

const FADE_SECONDS = 25;
const REPLACED_EVERY = (2 * TETHER_DEGREES) / DEGREES_PER_SECOND - FADE_SECONDS;
export type PassingClouds = Readonly<{ drift: number; before: number; beforeShare: number }>;

export function passingClouds(seconds: number): PassingClouds {
  const since = seconds + TETHER_DEGREES / DEGREES_PER_SECOND;
  const age = since % REPLACED_EVERY;
  const driftAt = (old: number): number => (old * DEGREES_PER_SECOND - TETHER_DEGREES) / FULL_TURN;
  const faded = Math.min(1, age / FADE_SECONDS);
  return { drift: driftAt(age), before: driftAt(age + REPLACED_EVERY), beforeShare: since < REPLACED_EVERY ? 0 : 1 - faded * faded * (3 - 2 * faded) };
}

const GOLDEN_SHARE = 0.618034;
export const driftOnArrival = (visitSeed: number): number => (visitSeed * GOLDEN_SHARE) % 1;

const TURN_WHEN_DRIFTING = -1;
export function cloudsToward(azimuthDegrees: number): number {
  const seenAt = ((azimuthDegrees - 90) * Math.PI) / 180;
  return seenAt + (TURN_WHEN_DRIFTING * Math.PI) / 2;
}
