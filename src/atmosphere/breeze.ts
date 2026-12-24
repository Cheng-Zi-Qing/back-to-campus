const SWELLS = [{ seconds: 23, share: 0.55 }, { seconds: 37, share: 0.3 }, { seconds: 14, share: 0.15 }] as const;
const LULL_BELOW = 0.2;
const FULL_ABOVE = 0.95;

export function breezeAt(seconds: number): number {
  const swell = SWELLS.reduce((sum, { seconds: period, share }) => sum + share * (0.5 - 0.5 * Math.cos((seconds * 2 * Math.PI) / period)), 0);
  const share = Math.min(1, Math.max(0, (swell - LULL_BELOW) / (FULL_ABOVE - LULL_BELOW)));
  return share * share * (3 - 2 * share);
}
