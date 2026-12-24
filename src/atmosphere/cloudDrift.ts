const DEGREES_PER_SECOND = 0.16;
const TETHER_DEGREES = 10;
const FULL_TURN = 360;

export const roamingDrift = (seconds: number): number => (seconds * DEGREES_PER_SECOND) / FULL_TURN;

export const tetheredDrift = (seconds: number): number => (TETHER_DEGREES * Math.sin((seconds * DEGREES_PER_SECOND) / TETHER_DEGREES)) / FULL_TURN;

const GOLDEN_SHARE = 0.618034;
export const driftOnArrival = (visitSeed: number): number => (visitSeed * GOLDEN_SHARE) % 1;
